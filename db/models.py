from __future__ import annotations
from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Text, DateTime, ForeignKey, create_engine
)
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(Text, nullable=False)
    company = Column(Text, nullable=False, default="")
    region = Column(String(20), nullable=False, default="Unknown")
    location = Column(Text, nullable=False, default="")
    category = Column(String(30), nullable=False, default="AI Engineering")
    tech_tags = Column(Text, nullable=False, default="")
    salary = Column(Text, nullable=False, default="Not disclosed")
    posted = Column(Text, nullable=False, default="Recent")
    funding = Column(Text, nullable=False, default="N/A")
    source = Column(Text, nullable=False, default="")
    apply_link = Column(Text, nullable=False, default="")
    company_linkedin = Column(Text, nullable=False, default="")
    company_website = Column(Text, nullable=False, default="")
    snippet = Column(Text, nullable=False, default="")
    search_id = Column(Integer, ForeignKey("searches.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    search = relationship("Search", back_populates="jobs")


class Search(Base):
    __tablename__ = "searches"

    id = Column(Integer, primary_key=True, autoincrement=True)
    query = Column(Text, nullable=False)
    provider = Column(String(20), nullable=False)
    num_results = Column(Integer, default=15)
    status = Column(String(20), default="pending")  # pending, running, completed, failed
    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
    results_count = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)

    jobs = relationship("Job", back_populates="search")


class Preference(Base):
    __tablename__ = "preferences"

    key = Column(String(255), primary_key=True)
    value = Column(Text, nullable=False)
