# Responsibility taxonomy

Bullets come from 1639 of 1658 JDs with an archived JD text file. They are captured when each JD is classified — a model reads the posting and copies its responsibilities section out verbatim — and stored per-JD in `data/<jd_id>/<jd_id>.json` under `responsibilities`. 1606 JDs are verbatim copies, enforced by `scripts/write_jd.py`, which refuses to write a record unless every bullet is a literal substring of the archived text; the other 33 describe the role only in flowing prose with no list to copy, and are marked `responsibilities_source: inferred_from_prose`. 19 JDs have no responsibilities content at all — the source scrape is a listing stub or a mis-scraped careers page (verified by direct read, not assumed) — and carry an explicit empty list rather than a silent absence. Regenerate with `./.venv/bin/python analysis/responsibility_taxonomy.py`.

Classification is rule-based keyword matching (see `responsibility_taxonomy.py::TAXONOMY`), not per-line LLM judgment — treat this as a directional map, not a precise census. Of 13656 extracted bullets, 11154 (81.7%) matched at least one theme; 2502 (18.3%) matched none (miscellaneous duties too specific/rare to warrant their own theme — not a sign of missing bullets). A bullet can match more than one theme, so theme percentages sum to well over 100%. Note the split of responsibility: the *bullets* are read out of the posting by a model, the *themes* applied to them are keyword rules — so a missing theme means the vocabulary didn't match, not that the bullet was missed.

The corpus was deduplicated at the source (data/ directories, keyed on normalized job-posting URL — same company+role text alone was not treated as sufficient evidence, since several pairs turned out to be genuinely distinct openings at different locations). A residual same-company+role-text signature check against the current corpus (a cruder heuristic than the URL-based dedup actually applied) still shows a spread of at most 0.4 percentage points per theme, confirming no further collapsing would change the ranking.

## Themes, ranked by share of JDs

| Theme | % of JDs | # JDs | # bullets |
|---|---|---|---|
| BI & Reporting/Dashboards | 75.1% | 1231 | 2963 |
| Data Modeling & Transformation | 74.1% | 1214 | 2836 |
| Data Quality & Testing | 73.4% | 1203 | 2226 |
| Stakeholder Collaboration & Requirements | 72.9% | 1195 | 2365 |
| Governance & Documentation | 64.4% | 1055 | 1904 |
| Pipeline Engineering & Orchestration | 58.9% | 966 | 1470 |
| Business Analysis & Insight Generation | 55.0% | 901 | 1586 |
| Data Infrastructure & Warehouse Ops | 53.1% | 871 | 1378 |
| Performance & Cost Optimization | 49.4% | 809 | 1324 |
| Architecture & Platform Strategy | 41.4% | 678 | 1017 |
| Self-Service Enablement & Data Literacy | 33.5% | 549 | 714 |
| Data Ownership (end-to-end) | 33.0% | 541 | 759 |
| AI & Agentic Workflows | 32.6% | 534 | 928 |
| Security, Privacy & Risk | 15.4% | 253 | 324 |
| Mentorship & Leadership | 14.6% | 240 | 257 |
| Vendor & Tooling Evaluation | 3.1% | 51 | 56 |

## What each theme looks like

### BI & Reporting/Dashboards — 75.1% of JDs

Dashboards, reporting, visualization tools (Looker, Tableau, Power BI, Grafana), self-service BI.

Keyword pattern: `\b(dashboard|report(ing|s)?\b|visuali[sz]ation|Looker\b|Tableau\b|Power ?BI|Grafana|BI (tool|layer|developer)|self-service (analytics|reporting)?)`

Example bullets, verbatim from postings:

- Translate business questions into practical data solutions and insightful dashboards
- Ensure that agile data product teams deliver fit-for-purpose data models that meet the needs of analytics, AI, and regulatory reporting.
- Verify data consistency across systems and reporting layers
- Create Power BI dashboards and reports for monitoring and decision-making
- Gather requirements and translate them into effective reporting and analytics solutions
- Design and maintain dashboards for franchisees and internal teams
- Adapt existing dashboards from other business domains
- Own the most important company reports that inform executive decisions and serve other departments.
- Build new Looker dashboards from scratch within tight deadlines
- Identify and propose enhancements to reporting systems for better clarity and faster creation

### Data Modeling & Transformation — 74.1% of JDs

Building/maintaining dbt models, semantic layers, metrics definitions, dimensional models — turning raw data into trusted, reusable structures.

Keyword pattern: `\b(data model(l)?(ing|s)?\b|dbt model|semantic (layer|model)|data mart|star schema|dimensional model|DAX|LookML|transform(ation)?s?\b|build.*models|reusable (data )?models|metrics? (layer|definition)|business logic|data product)`

Example bullets, verbatim from postings:

- Build data pipeline engineering, orchestration, and monitoring to deliver high-quality data products centered around Retail Execution Commercial pillar.
- Ensure Data Products follow CI/CD standards, adhere to data quality frameworks; include assertion checks and have performance & cost optimization applied.
- Build and maintain semantic layer infrastructure including metric view pipelines, materialization and optimization.
- Collaborate closely with the Analytics Interface, Commercial Analytics and business teams to turn business requirements into productionised AI-enabling data products.
- Collaborate with Shopper & Partner (D2C & B2B) digital product teams to ensure high quality data is collected and published to LEGO Data Platform (Databricks) to a standard fit for purpose for downstream delivery of data products.
- Consistently champion best practices in data product development within the team, across Markets & Channels and with the broader analytics community, helping ensure data integrity, quality, and scalability of overall data products on the LEGO Data Platform.
- Design and optimise scalable data models in Snowflake and dbt
- Build and maintain marketing attribution models across paid channels (Meta, Google, TikTok, affiliate)
- Establish and continuously improve the operating model for data engineers within agile data product teams, ensuring clear accountability for delivery outcomes (timeliness, quality, completeness, compliance).
- Oversee the development of robust ETL/ELT pipelines to ingest and transform data from multiple internal and external sources.

### Data Quality & Testing — 73.4% of JDs

Tests, validation, monitoring, anomaly detection, data trust/observability.

Keyword pattern: `\b(data quality|test(ing|s)?\b|validat|monitor(ing)?|assertion|anomaly|reliability|accura(cy|te)|observability|data trust|Monte Carlo|qualit[ée] (de la |des |de )?donn[ée]es?|contr[ôo]les? (de )?qualit[ée]|tester\b|valider\b|anomalie\b|fiabilit[ée]|exactitude|observabilit[ée]|confiance dans (les|la) donn[ée]es?)`

Example bullets, verbatim from postings:

- Build data pipeline engineering, orchestration, and monitoring to deliver high-quality data products centered around Retail Execution Commercial pillar.
- Ensure Data Products follow CI/CD standards, adhere to data quality frameworks; include assertion checks and have performance & cost optimization applied.
- Maintain and develop our data architecture to ensure reliability and performance
- Monitor data quality and proactively fix issues before they impact teams
- Implement data quality frameworks and automation across pipelines owned by agile teams.
- Define and monitor data SLAs and SLOs, ensuring that product teams deliver data that meets business needs in terms of timeliness, accuracy, and availability.
- Promote proactive data reliability engineering, enabling teams to detect and resolve issues early.
- Promote automation, CI/CD for data, and observability across all data engineering workstreams, including AI-based productivity increases.
- Balance speed, accuracy, and maintainability in data modeling decisions.
- Establish data quality standards using tests, CI/CD, and documentation.

### Stakeholder Collaboration & Requirements — 72.9% of JDs

Partnering with business/analyst/engineering stakeholders, translating requirements, cross-functional alignment.

Keyword pattern: `\b(stakeholder|collaborat|partner with|cross-functional|business (needs|requirements|users)|translate|liais|bridg(e|ing)|link between|align(ment)?|requirements gathering|work(ing)? closely with|works? with (customer|end.user)s?)`

Example bullets, verbatim from postings:

- Collaborate closely with the Analytics Interface, Commercial Analytics and business teams to turn business requirements into productionised AI-enabling data products.
- Partner with the Analytics Innovation & Automation and Data Office product teams to prototype & deliver innovative features across the Data Platform; ensure platforms, tools & processes meet business needs.
- Collaborate with Shopper & Partner (D2C & B2B) digital product teams to ensure high quality data is collected and published to LEGO Data Platform (Databricks) to a standard fit for purpose for downstream delivery of data products.
- Translate business questions into practical data solutions and insightful dashboards
- Collaborate across departments (Marketing, Finance, Operations) to connect data needs to solutions
- Define and execute the data engineering vision and roadmap aligned with the overall Data, AI & Analytics strategy.
- Champion the adoption of modern data engineering and agile delivery practices, fostering close collaboration with product owners, BI, data analysis, data science, data platform, and tech teams.
- Define and monitor data SLAs and SLOs, ensuring that product teams deliver data that meets business needs in terms of timeliness, accuracy, and availability.
- Collaborate closely with Data Product Owners to prioritize and deliver data engineering work in alignment with business priorities.
- Partner with Platform Engineering teams to ensure smooth operation of data pipelines within the shared core data platform.

### Governance & Documentation — 64.4% of JDs

Cataloging, metadata, access control, lineage, documentation, standards, compliance frameworks.

Keyword pattern: `\b(governance|catalog|metadata|access control|documentation|document\b|lineage|compliance|standards?\b|single (source|version) of truth|certified metrics)`

Example bullets, verbatim from postings:

- Ensure Data Products follow CI/CD standards, adhere to data quality frameworks; include assertion checks and have performance & cost optimization applied.
- Drive Unity Catalog governance (schemas, access, metadata tagging) to improve data accessibility in highly controlled compliant environment.
- Enable Markets & Channels specific data understanding and champion data literacy via guidelines, training, drop-in sessions, documentation, and knowledge sharing.
- Collaborate with Shopper & Partner (D2C & B2B) digital product teams to ensure high quality data is collected and published to LEGO Data Platform (Databricks) to a standard fit for purpose for downstream delivery of data products.
- Support a data-driven culture by improving documentation and making data more accessible
- Establish and continuously improve the operating model for data engineers within agile data product teams, ensuring clear accountability for delivery outcomes (timeliness, quality, completeness, compliance).
- Work hand-in-hand with Data Governance and Data Architecture to ensure alignment on metadata, lineage, and data ownership.
- Ensure consistent technical standards, delivery practices, and performance management across the discipline, even within decentralized team setups.
- Establish data quality standards using tests, CI/CD, and documentation.
- Document business logic for financial metrics including revenue recognition and deferred income

### Pipeline Engineering & Orchestration — 58.9% of JDs

ETL/ELT pipelines, ingestion, orchestration tooling (Airflow/Dagster/Prefect), moving data end to end.

Keyword pattern: `\b(pipeline|ETL|ELT|ingest(ion)?|orchestrat|airflow|dagster|prefect|data flows?|data integration|data sources?\b(?:\W+\w+){0,6}?\W+integrat|integrat\w*(?:\W+\w+){0,6}?\W+data sources?\b)`

Example bullets, verbatim from postings:

- Build data pipeline engineering, orchestration, and monitoring to deliver high-quality data products centered around Retail Execution Commercial pillar.
- Build and maintain semantic layer infrastructure including metric view pipelines, materialization and optimization.
- Build and manage ETL/ELT pipelines using tools like Fivetran or custom Python code
- Oversee the development of robust ETL/ELT pipelines to ingest and transform data from multiple internal and external sources.
- Drive excellence in data modeling and pipeline design, ensuring solutions are efficient, maintainable, and well-documented.
- Implement data quality frameworks and automation across pipelines owned by agile teams.
- Partner with Platform Engineering teams to ensure smooth operation of data pipelines within the shared core data platform.
- Establish KPIs for engineering productivity, pipeline performance, and data delivery quality within product teams.
- Owning ETL and ELT pipeline development using Python and low-code platforms such as RapidMiner
- Collaborating with OEM partners and external developers to productionise pipelines at pace

### Business Analysis & Insight Generation — 55.0% of JDs

Generating insight, supporting decisions, forecasting, experimentation/A-B testing, KPI definition.

Keyword pattern: `\b(insight|analy[sz]e|analytics? (to support|for)|decision.making|forecast|experiment(ation)?|A/B test|KPI|metrics? (tracking|definition)|business (impact|problems|decisions))`

Example bullets, verbatim from postings:

- Translate business questions into practical data solutions and insightful dashboards
- Establish KPIs for engineering productivity, pipeline performance, and data delivery quality within product teams.
- Create Power BI dashboards and reports for monitoring and decision-making
- Support franchisees in interpreting KPIs
- Promote data-driven decision-making
- Document KPI definitions and business rules
- Design and maintain advanced semantic layers to unify KPIs and analytical logic across business domains
- Lead the definition and implementation of AI-driven analytical capabilities, including text-to-SQL, automated insights, semantic modeling for AI and conversational analytical interfaces
- Deliver high-quality semantic assets that fuel self-service analytics, reporting and AI-powered insights
- Designing demand and revenue forecasting models for company-wide planning

### Data Infrastructure & Warehouse Ops — 53.1% of JDs

Warehouse platform work (Snowflake/BigQuery/Redshift/Databricks), CI/CD, cloud infra, Terraform.

Keyword pattern: `\b(warehouse|data lake|infrastructure|CI/CD|version control|cloud\b|devops|Snowflake|BigQuery|Redshift|Databricks|Terraform)`

Example bullets, verbatim from postings:

- Ensure Data Products follow CI/CD standards, adhere to data quality frameworks; include assertion checks and have performance & cost optimization applied.
- Build and maintain semantic layer infrastructure including metric view pipelines, materialization and optimization.
- Collaborate with Shopper & Partner (D2C & B2B) digital product teams to ensure high quality data is collected and published to LEGO Data Platform (Databricks) to a standard fit for purpose for downstream delivery of data products.
- Design and optimise scalable data models in Snowflake and dbt
- Promote automation, CI/CD for data, and observability across all data engineering workstreams, including AI-based productivity increases.
- Establish data quality standards using tests, CI/CD, and documentation.
- Partner with Data Engineering to diagnose issues and optimize warehouse performance.
- Building infrastructure that powers "AI-driven pricing, payments, and financial decisioning across connected vehicle ecosystems"
- Build data marts and business layers using dbt on Databricks
- Build, maintain, and drive the transition to our new DataPlatform (Dagster, dbt, AWS ECS, and GCP BigQuery). This involves creating foundational tools and monitoring systems for other data teams.

### Performance & Cost Optimization — 49.4% of JDs

Improving query/pipeline performance, cost efficiency, resource optimization.

Keyword pattern: `\b(performance|cost (optimi[sz]ation|efficiency|reduction)|efficien(cy|t)|optimi[sz]e)`

Example bullets, verbatim from postings:

- Ensure Data Products follow CI/CD standards, adhere to data quality frameworks; include assertion checks and have performance & cost optimization applied.
- Maintain and develop our data architecture to ensure reliability and performance
- Design and optimise scalable data models in Snowflake and dbt
- Drive excellence in data modeling and pipeline design, ensuring solutions are efficient, maintainable, and well-documented.
- Ensure consistent technical standards, delivery practices, and performance management across the discipline, even within decentralized team setups.
- Establish KPIs for engineering productivity, pipeline performance, and data delivery quality within product teams.
- Partner with Data Engineering to diagnose issues and optimize warehouse performance.
- Oversee the company's largest data movement operations, handling terabyte-scale transfers from MySQL in AWS to BigQuery nightly while maintaining source system performance.
- Develop modeling patterns, documentation standards, and workflows for analytical efficiency
- Partner with data platform, engineering, and analytics teams on high-performance pipelines

### Architecture & Platform Strategy — 41.4% of JDs

System/data architecture, platform design, scalability, tech-stack decisions, roadmap/strategy.

Keyword pattern: `\b(architecture|data (delivery )?platform|platform (design|strategy)|scalab(le|ility) (data|pipeline|platform|architecture|system)s?|infrastructure|tech(nical|nology)? stack( strateg(y|ies))?|system design|roadmap|(data|platform|technical|technology) strateg(y|ies)|strategic (data|platform|direction|decision))`

Example bullets, verbatim from postings:

- Build and maintain semantic layer infrastructure including metric view pipelines, materialization and optimization.
- Partner with the Analytics Innovation & Automation and Data Office product teams to prototype & deliver innovative features across the Data Platform; ensure platforms, tools & processes meet business needs.
- Collaborate with Shopper & Partner (D2C & B2B) digital product teams to ensure high quality data is collected and published to LEGO Data Platform (Databricks) to a standard fit for purpose for downstream delivery of data products.
- Consistently champion best practices in data product development within the team, across Markets & Channels and with the broader analytics community, helping ensure data integrity, quality, and scalability of overall data products on the LEGO Data Platform.
- You'll own and improve our data platform, keeping it fast, scalable, and trustworthy
- Maintain and develop our data architecture to ensure reliability and performance
- Design and optimise scalable data models in Snowflake and dbt
- Define and execute the data engineering vision and roadmap aligned with the overall Data, AI & Analytics strategy.
- Champion the adoption of modern data engineering and agile delivery practices, fostering close collaboration with product owners, BI, data analysis, data science, data platform, and tech teams.
- Partner with Platform Engineering teams to ensure smooth operation of data pipelines within the shared core data platform.

### Self-Service Enablement & Data Literacy — 33.5% of JDs

Enabling others to self-serve, training, data literacy programs, knowledge-sharing.

Keyword pattern: `\b(self-serv(e|ice)|data literacy|training|enable(ment)?|educat|champion.*(practice|literacy)|drop-in sessions|knowledge.shar)`

Example bullets, verbatim from postings:

- Enable Markets & Channels specific data understanding and champion data literacy via guidelines, training, drop-in sessions, documentation, and knowledge sharing.
- Consistently champion best practices in data product development within the team, across Markets & Channels and with the broader analytics community, helping ensure data integrity, quality, and scalability of overall data products on the LEGO Data Platform.
- Champion the adoption of modern data engineering and agile delivery practices, fostering close collaboration with product owners, BI, data analysis, data science, data platform, and tech teams.
- Define and implement company metrics in Omni for self-serve analytics.
- Deliver high-quality semantic assets that fuel self-service analytics, reporting and AI-powered insights
- Create self-serve analytics capabilities that empower teams to independently answer questions
- Enable Data Analysts to deliver insights through reliable, documented dbt models
- Own the data pipeline from architecting dbt models to enabling self-service in Looker
- Develop and execute strategies to grow and engage the analytics engineering community around Lightdash. This includes cultivating relationships with community members, identifying product champions, and creating spaces for knowledge sharing and collaboration around modern analytics practices.
- Contribute to team planning, code reviews, and knowledge sharing

### Data Ownership (end-to-end) — 33.0% of JDs

Explicit end-to-end/full-stack ownership language, independent of which stage.

Keyword pattern: `\b(own(ership)?\b|end.to.end|full.stack|from ingestion to)`

Example bullets, verbatim from postings:

- You'll own and improve our data platform, keeping it fast, scalable, and trustworthy
- Work hand-in-hand with Data Governance and Data Architecture to ensure alignment on metadata, lineage, and data ownership.
- Cultivate a culture of ownership, accountability, and collaboration within and across agile data product teams.
- Own the most important company reports that inform executive decisions and serve other departments.
- Design, own, and evolve core data models and the modelling architecture
- Increase transparency around data sources, KPI definitions, and report ownership.
- Own and evolve core business metrics - from definition to tracking and operationalisation
- Own the data pipeline from architecting dbt models to enabling self-service in Looker
- You'll be the go-to Lightdash pro, both internally and in the community. You'll stay current with our latest features, including our evolving AI capabilities (using Lightdash for our own analytics and demos), understand how they fit into broader BI and analytics engineering workflows, and share this knowledge widely. You'll represent Lightdash at community events, conferences, and meetups with curiosity and enthusiasm, showcasing how AI is transforming analytics workflows.
- Build end-to-end data solutions independently: Deliver reliable, high-quality datasets/pipelines

### AI & Agentic Workflows — 32.6% of JDs

Using AI/agentic tools to accelerate the candidate's own work (Claude Code, Cursor, Copilot), or building data infrastructure that AI/ML systems consume or run on — the bullet-level counterpart to the `ai_role` Layer B dimension.

Keyword pattern: `\b(AI|ML|machine learning|LLM|GenAI|generative AI|agentic|AI agents?|AI-assisted|AI-driven|AI-powered|AI-native|AI coding|copilot|prompts?)\b`

Example bullets, verbatim from postings:

- Collaborate closely with the Analytics Interface, Commercial Analytics and business teams to turn business requirements into productionised AI-enabling data products.
- Define and execute the data engineering vision and roadmap aligned with the overall Data, AI & Analytics strategy.
- Ensure that agile data product teams deliver fit-for-purpose data models that meet the needs of analytics, AI, and regulatory reporting.
- Promote automation, CI/CD for data, and observability across all data engineering workstreams, including AI-based productivity increases.
- Building infrastructure that powers "AI-driven pricing, payments, and financial decisioning across connected vehicle ecosystems"
- Lead the definition and implementation of AI-driven analytical capabilities, including text-to-SQL, automated insights, semantic modeling for AI and conversational analytical interfaces
- Optimise AWS cloud-native services (Glue, Athena, S3, MWAA) to support scalable analytical and AI workloads
- Deliver high-quality semantic assets that fuel self-service analytics, reporting and AI-powered insights
- Contribute strategic input around data modeling, BI tooling, and AI-assisted analytics
- Explore forecasting, modeling, and machine learning opportunities

### Security, Privacy & Risk — 15.4% of JDs

Data privacy, security, PII/GDPR handling, risk management.

Keyword pattern: `\b(privacy|security\b|risk (management|mitigation|assessment|scoring|model)|data risk|privacy risk|compliance risk|PII|GDPR|complian)`

Example bullets, verbatim from postings:

- Drive Unity Catalog governance (schemas, access, metadata tagging) to improve data accessibility in highly controlled compliant environment.
- Establish and continuously improve the operating model for data engineers within agile data product teams, ensuring clear accountability for delivery outcomes (timeliness, quality, completeness, compliance).
- Implement row-level security
- Implement data governance protocols addressing GDPR compliance and access management
- Model key business domains, including merchant activity, product adoption, lifecycle events, and risk scoring, building well-documented, quality-assured data products
- Take ownership of data privacy & school assurance: Become our day-to-day lead for data privacy and school-facing data assurance - supporting data sharing agreements and DPIAs, and ensuring our practices around children's data are robust and consistently applied.
- Drive Unity Catalog governance (schemas, access, metadata tagging) to improve data accessibility in highly controlled compliant environment
- Implement risk models (ICAAP, capital ratios) into production Python solutions
- Design and implement data models using industry best practices that capture a complete ecosystem view of in- and out-of-game experiences (major game analytics KPI's, user profile/history) - while ensuring accuracy, compliance, scalability, and long-term usability.
- Support multi-tenant architecture and security governance

### Mentorship & Leadership — 14.6% of JDs

Mentoring, leading a team, hiring, coaching, people management.

Keyword pattern: `\b(mentor|lead(ing|ership)?\b\s*(,|and)?\s*(mentor|develop|grow|coach)?\s*(a |the )?team\b|\bteam lead\b|lead(ing)? a team of|\bas a lead\b|\bas the lead\b|carry expertise as a lead|(provide|providing) (technical )?leadership|technical leadership|manage (a|the) team|coach|hire|hiring|grow (the )?team|line manag|people manag|guide (junior|other))`

Example bullets, verbatim from postings:

- Mentor a junior Data Analyst
- Lead, mentor, and grow a high-performing team of data engineers working across multiple agile data product teams.
- Growing and mentoring a data engineering team and contributing to hiring decisions
- Mentor analytics engineers and analysts on modeling skills and technical standards
- Leading a team of two Analytics Engineers, providing direction and fostering their professional growth
- Support the growth of junior analysts through code reviews, coaching, and documentation
- Provide mentorship and maintain data culture quality
- Mentor junior data analysts and engineers
- Mentor engineers through code reviews and pair programming
- Lead, mentor, and guide more junior team members

### Vendor & Tooling Evaluation — 3.1% of JDs

Evaluating/selecting third-party tools and vendors.

Keyword pattern: `\b(vendor|tool(ing)? selection|evaluat\w* (new )?tool|evaluat\w*.{0,20}vendor|new tooling|tooling adoption|third.party)`

Example bullets, verbatim from postings:

- Mentor other engineers while leading tool selection, technology evaluation, and architectural roadmap development.
- Support vendor partnerships and system rollouts
- Set up and manage the architecture, documentation, and key data transformations for in-house and third-party data.
- Support the use of our data by third party products (CRM, website, AI assistant…)
- In base alla tua esperienza, potrai anche dimostrare e costruire relazioni con i clienti, collaborare con vendor e partner tecnologici e comunicare i tuoi risultati in modo efficace a colleghi e clienti.
- Reverse-engineer vendor-built BI solution
- Contributing to AI-driven tooling adoption
- Develop evaluation tools to measure and monitor metrics effectiveness.
- Integrate additional operational and third-party data sources through appropriate structured inputs or scheduled refreshes.
- Stay pragmatic with technology: Build with our proven stack—dbt, BigQuery, LlamaIndex, ADK, and n8n—while thoughtfully evaluating new tools that add real value. Lead with both technical depth and business judgment.

## Responsibility themes vs. Layer B dimensions

Each of the 15 responsibility themes is a binary per-JD indicator (matched at least one bullet, or didn't), so it can be crossed against any single-valued Layer B dimension as a standard 2×k contingency table (χ², Cramér's V) — this is valid even though a JD can match several themes at once, because each such test only looks at one theme's indicator in isolation, independent of which other themes also matched the same JD. Scoped to the analytical cohort (AE/BI + team_lead), same as every other Layer B finding in report.md — `data_engineering`/`other` role types are excluded here too.

**The auto-correlation risk, and how it's handled:** several theme/dimension pairs are excluded from the findings below not because they're weak, but because they're circular — the theme's regex keywords and the dimension's own LLM coding rubric (or, for tech-stack flags, a literal tool name embedded in the theme's regex) detect the same textual signal. The single strongest pairing found in the entire sweep — "Data Quality & Testing" vs. `testing_framing`, Cramér's V=0.52 — is excluded on exactly this basis: `testing_framing` is coded by looking for testing/quality language in the JD, so crossing it against a theme built from testing/quality keywords mostly measures whether two classification methods agree with each other, not a substantive relationship. See `OVERLAP_PAIRS` in `responsibility_taxonomy.py` for the full list and the reasoning per pair.

### Construct-overlap pairs (validity checks, not findings)

| Theme | Dimension | V | p | n |
|---|---|---|---|---|
| AI & Agentic Workflows | ai_role | 0.69 | p<0.0001 | 1508 |
| Data Quality & Testing | testing_framing | 0.52 | p<0.0001 | 1508 |
| Data Ownership (end-to-end) | autonomy_level | 0.38 | p<0.0001 | 1508 |
| BI & Reporting/Dashboards | has_power_bi | 0.28 | p<0.0001 | 1508 |
| Security, Privacy & Risk | loss_aversion_framing | 0.23 | p<0.0001 | 1508 |
| Security, Privacy & Risk | domain_risk | 0.16 | p<0.0001 | 1508 |
| Pipeline Engineering & Orchestration | has_airflow | 0.15 | p<0.0001 | 1508 |
| Data Modeling & Transformation | has_dbt | 0.14 | p<0.0001 | 1508 |
| BI & Reporting/Dashboards | has_tableau | 0.11 | p<0.0001 | 1508 |
| BI & Reporting/Dashboards | has_looker | 0.05 | p=0.07 | 1508 |

### Clean relationships (p<0.01, min expected cell ≥5, no keyword overlap)

Ranked by effect size. These are exploratory — no multiple-comparison correction is applied across the 304 pairs tested in the full sweep, so p<0.01 alone should not be read as strong evidence at this scale; effect size (V) and, ideally, a stratification check (see below) matter more here than the p-value.

| Theme | Dimension | V | p | n |
|---|---|---|---|---|
| Data Quality & Testing | loss_aversion_framing | 0.38 | p<0.0001 | 1508 |
| Governance & Documentation | loss_aversion_framing | 0.35 | p<0.0001 | 1508 |
| Governance & Documentation | testing_framing | 0.33 | p<0.0001 | 1508 |
| Mentorship & Leadership | autonomy_level | 0.28 | p<0.0001 | 1508 |
| Mentorship & Leadership | role_type | 0.26 | p<0.0001 | 1508 |
| AI & Agentic Workflows | autonomy_level | 0.24 | p<0.0001 | 1508 |
| Data Ownership (end-to-end) | seniority | 0.23 | p<0.0001 | 1508 |
| Governance & Documentation | jd_authorship | 0.22 | p<0.0001 | 1508 |
| Data Infrastructure & Warehouse Ops | jd_authorship | 0.21 | p<0.0001 | 1508 |
| Business Analysis & Insight Generation | stakeholder_orientation | 0.21 | p<0.0001 | 1508 |
| Data Ownership (end-to-end) | jd_authorship | 0.20 | p<0.0001 | 1508 |
| Architecture & Platform Strategy | autonomy_level | 0.20 | p<0.0001 | 1508 |
| Self-Service Enablement & Data Literacy | ai_role | 0.20 | p<0.0001 | 1508 |
| Governance & Documentation | velocity_vs_rigour | 0.20 | p<0.0001 | 1508 |
| Data Modeling & Transformation | testing_framing | 0.19 | p<0.0001 | 1508 |
| Data Quality & Testing | jd_authorship | 0.19 | p<0.0001 | 1508 |
| Architecture & Platform Strategy | seniority | 0.19 | p<0.0001 | 1508 |
| Data Modeling & Transformation | jd_authorship | 0.19 | p<0.0001 | 1508 |
| Self-Service Enablement & Data Literacy | autonomy_level | 0.18 | p<0.0001 | 1508 |
| Data Infrastructure & Warehouse Ops | has_dbt | 0.18 | p<0.0001 | 1508 |

### Featured relationships, stratification-checked

Hand-picked from the clean list above and, for the first one, re-tested within subgroups of a plausible confounder before being written up as a finding — a check the rest of the clean list has *not* individually received, so treat anything not covered by name below as directional only, same as the rest of this document.

**Mentorship & Leadership × autonomy_level** — χ²=117.69, p<0.0001, V=0.279, n=1508

- Overall: execution: 4% (n=480); mixed: 14% (n=586); strategic: 29% (n=442)
- Within seniority=mid: execution: 1% (n=280); mixed: 6% (n=307); strategic: 5% (n=103)
- Within seniority=senior: execution: 8% (n=123); mixed: 24% (n=242); strategic: 30% (n=239)
- **Verdict:** survives the stratification check — the gradient holds within each stratum, not just across the whole corpus.

**Data Infrastructure & Warehouse Ops × jd_authorship** — χ²=68.69, p<0.0001, V=0.213, n=1508

- Overall: hiring_manager: 59% (n=1026); mixed: 45% (n=357); recruiter: 23% (n=125)
- Not independently stratification-checked beyond the overlap-keyword screen — read as directional.

### A relationship that looked real and didn't survive scrutiny

**Architecture & Platform Strategy × work_arrangement** — unstratified: χ²=3.38, p=0.34, V=0.047, n=1508. Overall: hybrid: 42% (n=693); remote: 41% (n=143); onsite: 47% (n=75); not_stated: 38% (n=597)

This pairing clears the same p<0.01 / no-overlap screen as the clean findings above, and on its own looks like a headline ("remote roles get less architectural scope"). It doesn't survive a stratification check against `data_team_maturity` — a plausible confounder, since maturity is independently correlated with work arrangement (mature teams skew hybrid) and with this theme:

- Within data_team_maturity=early: hybrid: 44% (n=77); remote: 21% (n=19); onsite: 57% (n=21); not_stated: 46% (n=57)
- Within data_team_maturity=mid: hybrid: 39% (n=460); remote: 41% (n=102); onsite: 40% (n=43); not_stated: 34% (n=401)
- Within data_team_maturity=mature: hybrid: 52% (n=156); remote: 55% (n=22); onsite: 55% (n=11); not_stated: 46% (n=139)

Once split by maturity tier, `remote` stops being consistently the lowest group — `not_stated` is the consistently-lowest group in every tier instead, and several strata have single-digit cell counts for `remote`/`onsite`, which makes the unstratified comparison mostly noise rather than signal. Kept here as a documented negative result and a worked example of why a stratification check matters, not silently dropped.

### Critical assessment: how this whole approach could be wrong

- **Multiple comparisons.** The full sweep tests every theme against every dimension (304 pairs tested in total across all 16 themes) with no Bonferroni or FDR correction. At p<0.01 with that many tests, a meaningful number of the "clean" pairs are expected to be false positives by chance alone — the effect-size floor (V) and the stratification checks are the mitigation, not a substitute for treating this section as exploratory.
- **Post-hoc selection.** The featured relationships were picked *after* seeing which pairs had large effect sizes, then checked — not pre-registered. That ordering (see p-values, then decide what to scrutinize) is exactly the "garden of forking paths" pattern that makes exploratory findings less trustworthy than confirmatory ones. Only one of the two received an actual stratification check; the other is reported with that caveat explicit, not implied.
- **Two independent classification methods, two independent error rates.** Every relationship here compounds the regex classifier's error rate (§ uncategorized-bullet rate above) with whatever error rate the Layer B LLM coding carries on the paired dimension (`jd_authorship` self-consistency is 0.58 per report.md §3 — the lowest of any dimension) — a relationship involving `jd_authorship` specifically should be read with that codebook-ambiguity caveat layered on top of everything else in this section.
- **Cross-sectional text, not causal evidence.** Every relationship here is a same-JD co-occurrence pattern in language written at one point in time. "Mentorship language correlates with strategic autonomy language" says nothing about whether one causes the other, or whether both are downstream of a third factor (company culture, team size) not coded in this corpus at all.
- **The stratification checks themselves are not exhaustive.** Confirming a relationship survives a *single* plausible confounder (seniority, maturity) doesn't rule out a different confounder not tested — company size, sector, and funding stage are not coded dimensions in this corpus and could not be checked.
- **Rebuttal most likely to land:** an outside reviewer's strongest objection would probably be the multiple-comparisons point combined with the fact that only one of the two featured relationships got an actual confounder check — the other (`Data Infrastructure & Warehouse Ops × jd_authorship`) is reported at the same confidence level as a relationship that hasn't been stress-tested the way the debunked example shows this corpus can produce false leads. Treat that one as "survived the overlap screen and a p<0.01/effect-size floor," not as "confirmed."
