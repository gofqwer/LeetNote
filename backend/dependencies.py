
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select

from database import get_session
from models import UserModel
from security import verifi_jwt_token
from sqlalchemy.ext.asyncio import AsyncSession


oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

async def get_current_user(token: str = Depends(oauth2_scheme), session: AsyncSession = Depends(get_session)) -> UserModel:
    credentials_exception = HTTPException(
        status_code=401,
        detail="Не удалось валидировать токен",
        headers={"WWW-Authenticate": "Bearer"},
    )

    email = verifi_jwt_token(token, credentials_exception)

    query = select(UserModel).where(UserModel.email == email)
    result = await session.execute(query)
    user = result.scalar_one_or_none()
    if user is None:
        raise credentials_exception

    return user

CurrentUserDep = Annotated[UserModel, Depends(get_current_user)]