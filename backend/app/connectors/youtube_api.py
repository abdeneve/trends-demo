from __future__ import annotations

import json
import os
import re
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from typing import Dict, Iterable, List, Optional

from dotenv import load_dotenv
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / "config" / ".env")

YOUTUBE_API_KEY = os.getenv("YOUTUBE_API_KEY")


class YouTubeClientError(RuntimeError):
    """Raised when the YouTube Data API client cannot be created."""


def _to_datetime(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    cleaned = value.replace("Z", "+00:00")
    try:
        return datetime.fromisoformat(cleaned)
    except ValueError:
        return None


_DURATION_PATTERN = re.compile(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?")


def _parse_duration_seconds(value: Optional[str]) -> Optional[int]:
    if not value:
        return None
    match = _DURATION_PATTERN.fullmatch(value)
    if not match:
        return None
    hours = int(match.group(1) or 0)
    minutes = int(match.group(2) or 0)
    seconds = int(match.group(3) or 0)
    return hours * 3600 + minutes * 60 + seconds


@lru_cache(maxsize=1)
def get_youtube_client():
    """Return a memoized YouTube Data API service client."""
    if not YOUTUBE_API_KEY:
        raise YouTubeClientError("YOUTUBE_API_KEY is missing, please set it in backend/config/.env")
    return build("youtube", "v3", developerKey=YOUTUBE_API_KEY)


def search_videos(
    topic: str,
    max_results: int = 10,
    *,
    order: str = "relevance",
    language: Optional[str] = None,
) -> List[Dict]:
    """Search for videos related to the provided topic."""
    service = get_youtube_client()
    allowed_orders = {"relevance", "date", "viewCount"}
    sanitized_order = order if order in allowed_orders else "relevance"
    limit = max(1, min(max_results, 50))

    request_params = {
        "q": topic,
        "part": "snippet",
        "type": "video",
        "maxResults": limit,
        "order": sanitized_order,
        "safeSearch": "none",
    }
    if language:
        request_params["relevanceLanguage"] = language

    response = service.search().list(**request_params).execute()

    videos: List[Dict] = []
    for index, item in enumerate(response.get("items", [])):
        snippet = item.get("snippet", {})
        video_id = item.get("id", {}).get("videoId")
        if not video_id:
            continue
        thumbnails = snippet.get("thumbnails", {})
        thumbnail_url = (
            thumbnails.get("high", {}).get("url")
            or thumbnails.get("medium", {}).get("url")
            or thumbnails.get("default", {}).get("url")
        )
        videos.append(
            {
                "video_id": video_id,
                "title": snippet.get("title"),
                "channel_id": snippet.get("channelId"),
                "channel_title": snippet.get("channelTitle"),
                "url": f"https://www.youtube.com/watch?v={video_id}",
                "thumbnail_url": thumbnail_url,
                "description": snippet.get("description"),
                "view_count": None,
                "published_at": _to_datetime(snippet.get("publishedAt")),
                "lang": snippet.get("defaultAudioLanguage") or snippet.get("defaultLanguage"),
                "relevance_score": max(0.0, 1.0 - 0.05 * index),
                "duration_seconds": None,
            }
        )

    if not videos:
        return videos

    try:
        stats_response = (
            service.videos()
            .list(part="statistics,contentDetails", id=",".join(v["video_id"] for v in videos))
            .execute()
        )
        details = {item["id"]: item for item in stats_response.get("items", [])}
        for video in videos:
            metadata = details.get(video["video_id"], {})
            statistics = metadata.get("statistics", {})
            content_details = metadata.get("contentDetails", {})
            try:
                video["view_count"] = int(statistics.get("viewCount", "0"))
            except (TypeError, ValueError):
                video["view_count"] = None
            video["duration_seconds"] = _parse_duration_seconds(content_details.get("duration"))
    except HttpError:
        # The statistics endpoint can fail when quota is exhausted; keep base data.
        pass

    return videos


def _is_comments_disabled_error(error: HttpError) -> bool:
    """Return true when the error indicates comments are disabled for a video."""
    try:
        payload = json.loads(error.content.decode("utf-8"))
    except (AttributeError, UnicodeDecodeError, json.JSONDecodeError):
        return False
    for item in payload.get("error", {}).get("errors", []):
        if item.get("reason") == "commentsDisabled":
            return True
    return False


def fetch_comments(video_ids: Iterable[str], max_per_video: int = 20) -> List[Dict]:
    """Fetch a sample of comments for the provided list of video IDs."""
    service = get_youtube_client()
    collected: List[Dict] = []
    for video_id in video_ids:
        page_token = None
        fetched = 0
        while fetched < max_per_video:
            request = (
                service.commentThreads()
                .list(
                    part="snippet",
                    videoId=video_id,
                    maxResults=min(100, max_per_video - fetched),
                    order="relevance",
                    textFormat="plainText",
                    pageToken=page_token,
                )
            )
            try:
                data = request.execute()
            except HttpError as exc:
                if exc.resp.status == 403 and _is_comments_disabled_error(exc):
                    # Skip videos where comments are disabled but keep processing the rest.
                    break
                raise
            for item in data.get("items", []):
                snippet = item.get("snippet", {}).get("topLevelComment", {}).get("snippet", {})
                collected.append(
                    {
                        "comment_id": item.get("id"),
                        "video_id": video_id,
                        "author": snippet.get("authorDisplayName"),
                        "text": snippet.get("textDisplay", ""),
                        "like_count": snippet.get("likeCount", 0),
                        "reply_count": item.get("snippet", {}).get("totalReplyCount", 0),
                        "published_at": _to_datetime(snippet.get("publishedAt")),
                    }
                )
                fetched += 1
                if fetched >= max_per_video:
                    break
            page_token = data.get("nextPageToken")
            if not page_token:
                break
    return collected
