# Weekstream

## CGI Retail Hiring Studio

De webapplicatie voor vacature-intake, vacaturetekstgeneratie,
recruitmentstrategie en de wekelijkse recruitmentmotion staat in
[`hiring-studio/`](./hiring-studio/). Zie
[`hiring-studio/README.md`](./hiring-studio/README.md) voor installatie en
configuratie, en [`hiring-studio/ARCHITECTUUR.md`](./hiring-studio/ARCHITECTUUR.md)
voor het architectuurvoorstel.

```bash
cd hiring-studio && npm install && npm run setup && npm run dev
```

## AI News Agent

De Python-scripts in de root (`ai_news_agent.py`, `sources.yaml`,
`retail_keywords.yaml`) vormen een losstaande nieuwsbriefing-agent. De
onderstaande omgevingsvariabelen horen daarbij.

# Optional: better summaries with OpenAI
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini

# Display timezone
DIGEST_TIMEZONE=Europe/Amsterdam

# Optional e-mail delivery
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_STARTTLS=true
SMTP_SSL=false
SMTP_USER=
SMTP_PASSWORD=
EMAIL_FROM=
EMAIL_TO=you@example.com
EMAIL_SUBJECT_PREFIX=AI News Digest

# Optional logging
LOG_LEVEL=INFO
