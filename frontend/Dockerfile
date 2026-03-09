FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY main.py .

ENV SECRET_KEY="change-this-to-a-real-secret-in-production"
ENV DB_PATH="/data/codepulse.db"
ENV ALLOWED_ORIGINS="http://localhost:5173,https://yourdomain.com"

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
