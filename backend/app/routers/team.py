from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.deps import get_current_user, get_workspace_context
from app.models import Invite, User, Workspace, WorkspaceMember
from app.schemas import AcceptInviteRequest, InviteCreate, InviteOut, MemberOut
from app.security import generate_opaque_token

router = APIRouter(prefix="/team", tags=["team"])


@router.get("/members", response_model=list[MemberOut])
def list_members(
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    members = (
        db.query(WorkspaceMember)
        .options(joinedload(WorkspaceMember.user))
        .filter(WorkspaceMember.workspace_id == workspace.id)
        .order_by(WorkspaceMember.created_at.asc())
        .all()
    )
    return [
        MemberOut(
            id=m.id,
            workspace_id=m.workspace_id,
            user_id=m.user_id,
            role=m.role,
            name=m.user.name,
            email=m.user.email,
            created_at=m.created_at,
        )
        for m in members
    ]


@router.get("/invites", response_model=list[InviteOut])
def list_invites(
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    return (
        db.query(Invite)
        .filter(Invite.workspace_id == workspace.id, Invite.accepted_at.is_(None))
        .order_by(Invite.expires_at.desc())
        .all()
    )


@router.post("/invites", response_model=InviteOut, status_code=status.HTTP_201_CREATED)
def create_invite(
    payload: InviteCreate,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, current_member = ctx
    if current_member.role not in ("owner", "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only owners or admins can invite members")

    email = payload.email.strip().lower()
    existing_user = db.query(User).filter(User.email == email).first()
    if existing_user:
        already_member = (
            db.query(WorkspaceMember)
            .filter(WorkspaceMember.workspace_id == workspace.id, WorkspaceMember.user_id == existing_user.id)
            .first()
        )
        if already_member:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="User is already a workspace member")

    existing_invite = (
        db.query(Invite)
        .filter(Invite.workspace_id == workspace.id, Invite.email == email)
        .first()
    )
    if existing_invite:
        existing_invite.role = payload.role
        existing_invite.token = generate_opaque_token()
        existing_invite.expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        existing_invite.accepted_at = None
        db.commit()
        db.refresh(existing_invite)
        return existing_invite

    invite = Invite(
        workspace_id=workspace.id,
        email=email,
        role=payload.role,
        token=generate_opaque_token(),
        expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )
    db.add(invite)
    db.commit()
    db.refresh(invite)
    return invite


@router.post("/invites/accept")
def accept_invite(
    payload: AcceptInviteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    invite = db.query(Invite).filter(Invite.token == payload.token).first()
    if not invite or invite.accepted_at is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or already used invite")

    exp = invite.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invite expired")

    existing = (
        db.query(WorkspaceMember)
        .filter(WorkspaceMember.workspace_id == invite.workspace_id, WorkspaceMember.user_id == current_user.id)
        .first()
    )
    if not existing:
        db.add(WorkspaceMember(workspace_id=invite.workspace_id, user_id=current_user.id, role=invite.role))
    invite.accepted_at = datetime.now(timezone.utc)
    db.commit()
    return {"workspace_id": invite.workspace_id, "role": invite.role}


@router.delete("/invites/{invite_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_invite(
    invite_id: str,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, current_member = ctx
    if current_member.role not in ("owner", "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only owners or admins can revoke invites")
    invite = db.query(Invite).filter(Invite.id == invite_id, Invite.workspace_id == workspace.id).first()
    if not invite:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invite not found")
    db.delete(invite)
    db.commit()


@router.delete("/members/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_member(
    member_id: str,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, current_member = ctx
    if current_member.role not in ("owner", "admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only owners or admins can remove members")
    member = (
        db.query(WorkspaceMember)
        .filter(WorkspaceMember.id == member_id, WorkspaceMember.workspace_id == workspace.id)
        .first()
    )
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")
    if member.role == "owner":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot remove workspace owner")
    db.delete(member)
    db.commit()
