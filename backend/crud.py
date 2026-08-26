from schemas import NoteChangeSchema, NoteSchema
from database import  engine, get_session
from database import Base
from fastapi import Depends, HTTPException
from typing import Annotated
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from models import NoteModel

SessionDep = Annotated[AsyncSession, Depends(get_session)]


#очистка базы данных
async def setup_database():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
        return {"ok": True}


#добавление заметки в бд
async def create_notes(notes: NoteSchema, user_id: int, session: SessionDep):
    new_note = NoteModel(
        title=notes.title,
        note=notes.note,
        user_id=user_id
    )
    session.add(new_note)
    await session.commit()
    return {"ok": "Заметка добавлена"}


#получить\посмотреть все заметки в бд
async def get_notes(user_id: int, session: SessionDep):
    query = select(NoteModel).where(NoteModel.user_id == user_id)
    result = await session.execute(query)
    return result.scalars().all()

# удалить заметку в бд
async def delete_note(note_id: int, user_id: int, session: SessionDep):
    note = await session.get(NoteModel, note_id)
    if note is None or note.user_id != user_id:
        raise HTTPException(status_code=404, detail="Заметка не найдена")

    await session.delete(note)
    await session.commit()
    return {"ok": "Заметка успешно удалена"}


#изменение заметок
async def change_note(note_id: int, user_id: int, payload: NoteChangeSchema, session: SessionDep):
    note = await session.get(NoteModel, note_id)
    if note is None or note.user_id != user_id:
        raise HTTPException(status_code=404, detail="Заметка не найдена")
    if payload.title is not None:
        note.title = payload.title
    if payload.note is not None:
        note.note = payload.note

    await session.commit() #сначало комит потом рефреш
    await session.refresh(note)
    return {"ok": "Заметка успешно изменена"}

#поиск заметок по названию в бд
async def search_notes(title_note: str, user_id: int, session: SessionDep):
    query = select(NoteModel).where((NoteModel.title.ilike(f"%{title_note}%")), NoteModel.user_id == user_id)
    result = await session.execute(query)
    note = result.scalars().all()
    if note is None:
        raise HTTPException(status_code=404, detail="Заметка не найдена")
    return note


