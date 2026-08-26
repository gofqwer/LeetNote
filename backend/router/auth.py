from typing import Annotated
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import Depends, FastAPI, APIRouter, HTTPException
from sqlalchemy import select

from dependencies import CurrentUserDep
from database import get_session
from crud import SessionDep
from models import UserModel
from schemas import UserCreate, UserOut, TokenModel
from security import create_access_token, get_hash_password, verifi_jwt_token, verifi_password
from fastapi.security import OAuth2PasswordRequestForm, OAuth2PasswordBearer

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")
FormDataDep = Annotated[OAuth2PasswordRequestForm, Depends()]

router = APIRouter(prefix="/auth", tags=["Auth"])

#ручка регистрации
@router.post("/register", response_model=UserOut)
async def register(user_data: UserCreate, sessions: SessionDep):
    query = select(UserModel).where((UserModel.email == user_data.email) | (UserModel.username == user_data.username)) # проверка, что либо email либо username уже есть такой, если так не сделать, то у всех будет уникальные юз 
    result = await sessions.execute(query)
    existing_user = result.scalar_one_or_none()

    if existing_user is not None:
        raise HTTPException(detail="Такой email или username уже зарегестрирован", status_code=409)

    hash_pwrd = get_hash_password(user_data.password)

    new_user = UserModel(
        username= user_data.username,
        hashed_password= hash_pwrd,
        email= user_data.email,
    )

    sessions.add(new_user)
    await sessions.commit()
    await sessions.refresh(new_user)
    return new_user

    
#ручка авторизации
@router.post("/login", response_model= TokenModel)
async def login_access_token (form_data: FormDataDep, session: SessionDep):
    query = select(UserModel).where(UserModel.email == form_data.username) # записать в query ту модель из базы данных, email которой равен введенному email
    result = await session.execute(query)
    user = result.scalar_one_or_none()

    if not user or not verifi_password(form_data.password, user.hashed_password): #если в user нет данных или не сходится пароль, то ошибка
        raise HTTPException(
            status_code=401, 
            detail="Неверный email или пароль", 
            headers={"WWW-Authenticate": "Bearer"}) # сообщает, что используется схема авторизации Bearer

    access_token = create_access_token(data={"sub": user.email}) #передаем только email тк для индентификации достаточно email

    return {"access_token": access_token, "type_token": "bearer"}


#ручка получения информации о пользователе по JWT токену
@router.get("/me", response_model=UserOut)
async def get_current_user_route(current_user: CurrentUserDep):
    return current_user


    