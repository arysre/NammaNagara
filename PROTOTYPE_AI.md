# Prototype Gemini configuration

Server secrets only: ENABLE_PROTOTYPE_AI=true, ENABLE_GEMINI_CHAT=true, and the existing GEMINI_API_KEY. Enable ENABLE_GEMINI_MODERATION=true independently for recommendations.

PROTOTYPE_FIXTURE_HASHES is a comma-separated allowlist of SHA-256 hex digests of UTF-8 JSON.stringify output. Review each snapshot as fictional before adding its hash. Retrieval snapshots are arrays [id,title,category_id,status]; moderation snapshots are [title,description,category_id]. Exact content changes require renewed review. Never approve arbitrary submissions or use ID prefixes as provenance. Notes are never transmitted.

PROTOTYPE_CIVIC_VOCABULARY optionally adds whitespace-separated, reviewed civic terms and multilingual words. The built-in closed vocabulary supports basic English civic questions and contextual follow-ups. Unknown words, digits and contact markers prevent Gemini processing; records-only search remains available. Do not add personal names. This intentionally limits free-form phrasing; it is not a general PII detector or a guarantee that all semantic personal information can be detected. Deploy only as a fictional-data prototype.

Eligible user-question history is bounded and filtered; assistant text is excluded. Gemini translation, existing budgets/timeouts, citation checks and deterministic fallback are retained. Moderation is recommendation-only. No deployment or provider calls were performed during implementation.
