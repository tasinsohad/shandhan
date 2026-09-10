from __future__ import annotations
from datetime import datetime
from pathlib import Path
from typing import Optional
from sqlalchemy import create_engine, desc, func
from sqlalchemy.orm import sessionmaker, Session

from .models import Base, Job, Search, Preference


DB_PATH = Path(__file__).resolve().parent.parent / "data" / "app.db"


def get_engine(db_path: Optional[Path] = None):
    path = db_path or DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    return create_engine(f"sqlite:///{path}", echo=False)


class JobRepository:
    def __init__(self, db_path: Optional[Path] = None):
        self.engine = get_engine(db_path)
        Base.metadata.create_all(self.engine)
        self.SessionFactory = sessionmaker(bind=self.engine)

    def _session(self) -> Session:
        return self.SessionFactory()

    # --- Jobs ---
    def add_job(self, job_data: dict, search_id: Optional[int] = None) -> int:
        with self._session() as session:
            job = Job(**job_data, search_id=search_id)
            session.add(job)
            session.commit()
            return job.id

    def add_jobs_bulk(self, jobs: list[dict], search_id: Optional[int] = None) -> int:
        with self._session() as session:
            count = 0
            for job_data in jobs:
                job = Job(**job_data, search_id=search_id)
                session.add(job)
                count += 1
            session.commit()
            return count

    def get_jobs(
        self,
        region: Optional[str] = None,
        category: Optional[str] = None,
        source: Optional[str] = None,
        search_text: Optional[str] = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict]:
        with self._session() as session:
            query = session.query(Job)
            if region:
                query = query.filter(Job.region == region)
            if category:
                query = query.filter(Job.category == category)
            if source:
                query = query.filter(Job.source == source)
            if search_text:
                like = f"%{search_text}%"
                query = query.filter(
                    (Job.title.ilike(like)) |
                    (Job.company.ilike(like)) |
                    (Job.tech_tags.ilike(like))
                )
            jobs = query.order_by(desc(Job.created_at)).offset(offset).limit(limit).all()
            return [self._job_to_dict(j) for j in jobs]

    def count_jobs(self, region: Optional[str] = None) -> int:
        with self._session() as session:
            query = session.query(Job)
            if region:
                query = query.filter(Job.region == region)
            return query.count()

    def count_jobs_by_region(self) -> dict[str, int]:
        with self._session() as session:
            results = session.query(Job.region, func.count(Job.id)).group_by(Job.region).all()
            return {r: c for r, c in results}

    def count_jobs_by_category(self) -> dict[str, int]:
        with self._session() as session:
            results = session.query(Job.category, func.count(Job.id)).group_by(Job.category).all()
            return {c: n for c, n in results}

    def delete_job(self, job_id: int) -> bool:
        with self._session() as session:
            job = session.query(Job).filter(Job.id == job_id).first()
            if job:
                session.delete(job)
                session.commit()
                return True
            return False

    def _job_to_dict(self, job: Job) -> dict:
        return {
            "id": job.id,
            "title": job.title,
            "company": job.company,
            "region": job.region,
            "location": job.location,
            "category": job.category,
            "tech_tags": job.tech_tags,
            "salary": job.salary,
            "posted": job.posted,
            "funding": job.funding,
            "source": job.source,
            "apply_link": job.apply_link,
            "company_linkedin": job.company_linkedin,
            "company_website": job.company_website,
            "snippet": job.snippet,
            "search_id": job.search_id,
            "created_at": job.created_at.isoformat() if job.created_at else None,
        }

    # --- Searches ---
    def add_search(self, query: str, provider: str, num_results: int = 15) -> int:
        with self._session() as session:
            search = Search(query=query, provider=provider, num_results=num_results, status="running")
            session.add(search)
            session.commit()
            return search.id

    def update_search(self, search_id: int, **kwargs) -> None:
        with self._session() as session:
            search = session.query(Search).filter(Search.id == search_id).first()
            if search:
                for k, v in kwargs.items():
                    setattr(search, k, v)
                session.commit()

    def get_recent_searches(self, limit: int = 20) -> list[dict]:
        with self._session() as session:
            searches = session.query(Search).order_by(desc(Search.started_at)).limit(limit).all()
            return [
                {
                    "id": s.id,
                    "query": s.query,
                    "provider": s.provider,
                    "status": s.status,
                    "started_at": s.started_at.isoformat() if s.started_at else None,
                    "completed_at": s.completed_at.isoformat() if s.completed_at else None,
                    "results_count": s.results_count,
                    "error_message": s.error_message,
                }
                for s in searches
            ]

    # --- Preferences ---
    def get_preference(self, key: str, default: Optional[str] = None) -> Optional[str]:
        with self._session() as session:
            pref = session.query(Preference).filter(Preference.key == key).first()
            return pref.value if pref else default

    def set_preference(self, key: str, value: str) -> None:
        with self._session() as session:
            pref = session.query(Preference).filter(Preference.key == key).first()
            if pref:
                pref.value = value
            else:
                pref = Preference(key=key, value=value)
                session.add(pref)
            session.commit()

    def vacuum(self) -> None:
        with self._session() as session:
            session.execute("VACUUM")
