from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field, field_validator

RitualId = Literal["lantern", "shatter", "iron_curse", "perma_mute"]


class ReapCreate(BaseModel):
    target_name: str = Field(..., min_length=1, max_length=42)
    ritual_id: RitualId = "lantern"
    offense: str = Field(default="", max_length=54)
    tilt_level: int = Field(default=5, ge=1, le=10)

    @field_validator("target_name")
    @classmethod
    def validate_non_blank(cls, value: str) -> str:
        cleaned = " ".join(value.strip().split())
        if not cleaned:
            raise ValueError("Target summoner name cannot be empty.")
        return cleaned


class SoulEntry(BaseModel):
    id: int
    name: str
    ritual_id: RitualId
    offense: str
    reap_count: int
    avg_tilt: float
    first_reaped_at: int
    last_reaped_at: int


class StatsResponse(BaseModel):
    unique_souls: int
    total_reaps: int
    avg_tilt: float
    top_ritual: str


class ReapResponse(BaseModel):
    soul: SoulEntry
    stats: StatsResponse


class LeaderboardResponse(BaseModel):
    entries: list[SoulEntry]
    stats: StatsResponse
