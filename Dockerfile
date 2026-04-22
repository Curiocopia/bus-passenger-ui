FROM python:3.12-slim

RUN addgroup --system appgroup \
    && adduser --system --ingroup appgroup --home /app appuser

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ /app/
COPY app/static /app/static/

RUN chown -R appuser:appgroup /app

USER appuser

CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8080"]
