from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import check_client_limit, get_workspace_context
from app.models import Client, Workspace, WorkspaceMember
from app.schemas import ClientCreate, ClientOut, ClientUpdate

router = APIRouter(prefix="/clients", tags=["clients"])


@router.get("", response_model=list[ClientOut])
def list_clients(
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    return (
        db.query(Client)
        .filter(Client.workspace_id == workspace.id)
        .order_by(Client.created_at.desc())
        .all()
    )


@router.post("", response_model=ClientOut, status_code=status.HTTP_201_CREATED)
def create_client(
    payload: ClientCreate,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    check_client_limit(db, workspace.id)

    client = Client(
        workspace_id=workspace.id,
        name=payload.name.strip(),
        email=payload.email.strip().lower(),
        phone=payload.phone.strip(),
        company=payload.company.strip(),
        status=payload.status,
        notes=payload.notes,
    )
    db.add(client)
    db.commit()
    db.refresh(client)
    return client


@router.get("/{client_id}", response_model=ClientOut)
def get_client(
    client_id: str,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    client = db.query(Client).filter(Client.id == client_id, Client.workspace_id == workspace.id).first()
    if not client:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client not found")
    return client


@router.patch("/{client_id}", response_model=ClientOut)
def update_client(
    client_id: str,
    payload: ClientUpdate,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    client = db.query(Client).filter(Client.id == client_id, Client.workspace_id == workspace.id).first()
    if not client:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(client, field, value.strip() if isinstance(value, str) and field != "notes" else value)

    db.commit()
    db.refresh(client)
    return client


@router.delete("/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_client(
    client_id: str,
    ctx: tuple[Workspace, WorkspaceMember] = Depends(get_workspace_context),
    db: Session = Depends(get_db),
):
    workspace, _ = ctx
    client = db.query(Client).filter(Client.id == client_id, Client.workspace_id == workspace.id).first()
    if not client:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Client not found")
    db.delete(client)
    db.commit()
