from passlib.context import CryptContext
from datetime import datetime, timedelta, timezone
from jose import JWTError, jwt
from config import settings
pwd_context = CryptContext(schemes="bcrypt", deprecated="auto")

#получения хешуриемого пароля
def get_hash_password(password: str) -> str:
    return pwd_context.hash(password)


#верефикация хешируемого пароль(проверяет, есть ли в базе данных)
def verifi_password(password: str, hashed_password: str) -> bool:
    return pwd_context.verify(password, hashed_password)

    
#создание JWT токена
def create_access_token(data: dict, expires_delta: timedelta = None):
    to_encode = data.copy() #копируем данные, чтобы их не изменять
    if expires_delta is not None:
        expire = datetime.now(timezone.utc) + expires_delta 
    else: 
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES) #проверка, передали срок дейст-я токена или нет

    to_encode.update({"exp": expire}) #добавили в payload инфу о сроке действия токена

    encoded_jwt_token = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt_token


#верификация jwt токена
def verifi_jwt_token(token, credentials_exception):
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]) #в payload записываем декодированные данные токена
        email: str = payload.get("sub") # емейлу присваиваем адрес из payload
        if email is None:
            raise credentials_exception #если емейл отсутствует  выбрасываем ошибку, иначе возвращаем
        return email
    except JWTError:
        raise credentials_exception