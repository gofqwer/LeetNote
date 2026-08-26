
from typing import Annotated

from fastapi import APIRouter, Path

from crud import SessionDep, change_note, create_notes, delete_note, get_notes, search_notes, setup_database
from dependencies import CurrentUserDep
from schemas import NoteChangeSchema, NoteGetSchema, NoteSchema


router = APIRouter(tags=["Notes"])

#ручка создания пустой таблицы
@router.post("/setup_database", summary="Создать пустую базу данных")
async def setup_database_route():
    return await setup_database()




#ручка создания заметки
@router.post("/notes", summary="Добавить заметку")
async def create_notes_route(notes: NoteSchema,current_user: CurrentUserDep, session: SessionDep):
    return await create_notes(notes,current_user.id, session)



#ручка получения всех заметок
@router.get("/notes", summary="Посмотреть заметки", response_model=list[NoteGetSchema])
async def get_notes_route(current_user: CurrentUserDep, session: SessionDep):
    return await get_notes(current_user.id, session)

#ручка поиска заметки
@router.get("/notes/{title_note}", summary="Поиск заметки по названию")
async def search_notes_route(title_note: Annotated[str, Path(
    title="Поиск заметки",
      description="Введите название заметки",
        min_length=1,
          max_length= 200)],current_user: CurrentUserDep, session: SessionDep):
    return await search_notes(title_note,current_user.id, session)



#ручка удаления заметки
@router.delete("/notes/{note_id}", summary="Удалить заметку")
async def delete_note_route(note_id: Annotated[int, Path(
    title="Удалить заметку",
      description="Введите id заметки",
        ge= 1)], current_user: CurrentUserDep, session: SessionDep):
    return await delete_note(note_id, current_user.id, session)




#ручка изменения заметки
@router.patch("/notes/{note_id}", summary="Изменить заметку")
async def change_note_route(note_id: Annotated[int, Path(
    title="Изменить заметку",
      description= "Введите id заметки", ge=1)],
        payload: NoteChangeSchema, current_user: CurrentUserDep, session: SessionDep):
    return await change_note(note_id, current_user.id, payload, session)
