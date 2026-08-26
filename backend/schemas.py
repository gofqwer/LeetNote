from pydantic import BaseModel, ConfigDict, EmailStr, Field

#схема создания заметки
class NoteSchema(BaseModel):
    title: str = Field(min_length=1, max_length=200, description="Название заметки")
    note: str = Field(min_length=1, description="Текст заметки")
    model_config = ConfigDict(extra="forbid")

#получение всех заметок
class NoteGetSchema(NoteSchema):
    id: int = Field(ge=1)
    model_config = ConfigDict(extra="forbid", from_attributes=True)
    
#изменение названия и самой заметки
class NoteChangeSchema(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length= 200, description="Новое название заметки")
    note: str | None =  Field(default=None, min_length=1, description="Новый текст заметки")
    model_config = ConfigDict(extra="forbid")

#создание пользователя
class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=35, description="Имя пользователя")
    password: str = Field(min_length=6, max_length = 50, description="Пароль пользователя")
    email: EmailStr
    model_config = ConfigDict(extra="forbid")

class UserOut(BaseModel):
    id: int
    username: str
    email: EmailStr
    model_config = ConfigDict(from_attributes=True)

class TokenModel(BaseModel):
    access_token: str
    type_token: str
    model_config = ConfigDict(from_attributes=True)
