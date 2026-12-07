FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# INSTALL_DEV=1 (docker compose de développement) ajoute pytest & co.
ARG INSTALL_DEV=0
COPY requirements.txt requirements-dev.txt ./
RUN pip install --upgrade pip && \
    if [ "$INSTALL_DEV" = "1" ]; then pip install -r requirements-dev.txt; else pip install -r requirements.txt; fi

COPY . .

EXPOSE 8000
ENTRYPOINT ["sh", "/app/entrypoint.sh"]
# DJANGO_DEBUG=0 → gunicorn sur $PORT (Railway, production) ; sinon serveur de développement
CMD ["sh", "-c", "if [ \"$DJANGO_DEBUG\" = \"0\" ]; then exec gunicorn config.wsgi:application --bind [::]:${PORT:-8000} --workers ${WEB_CONCURRENCY:-3} --timeout 60 --access-logfile -; else exec python manage.py runserver 0.0.0.0:8000; fi"]
