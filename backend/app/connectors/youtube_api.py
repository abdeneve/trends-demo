from __future__ import annotations

import json
import os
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


@lru_cache(maxsize=1)
def get_youtube_client():
    """Return a memoized YouTube Data API service client."""
    if not YOUTUBE_API_KEY:
        raise YouTubeClientError("YOUTUBE_API_KEY is missing, please set it in backend/config/.env")
    return build("youtube", "v3", developerKey=YOUTUBE_API_KEY)


def search_videos(topic: str, max_results: int = 10) -> List[Dict]:
    """Search for videos related to the provided topic."""
    service = get_youtube_client()
    response = (
        service.search()
        .list(
            q=topic,
            part="snippet",
            type="video",
            maxResults=min(max_results, 50),
            order="relevance",
            safeSearch="none",
        )
        .execute()
    )

    videos: List[Dict] = []
    for item in response.get("items", []):
        snippet = item.get("snippet", {})
        video_id = item.get("id", {}).get("videoId")
        if not video_id:
            continue
        videos.append(
            {
                "video_id": video_id,
                "title": snippet.get("title"),
                "channel_id": snippet.get("channelId"),
                "channel_title": snippet.get("channelTitle"),
                "url": f"https://www.youtube.com/watch?v={video_id}",
                "view_count": None,
                "published_at": _to_datetime(snippet.get("publishedAt")),
                "lang": snippet.get("defaultAudioLanguage") or snippet.get("defaultLanguage"),
                "relevance_score": 0.8,
            }
        )

    if not videos:
        return videos

    try:
        stats_response = (
            service.videos()
            .list(part="statistics", id=",".join(v["video_id"] for v in videos))
            .execute()
        )
        statistics = {item["id"]: item.get("statistics", {}) for item in stats_response.get("items", [])}
        for video in videos:
            if video["video_id"] in statistics:
                try:
                    video["view_count"] = int(statistics[video["video_id"]].get("viewCount", "0"))
                except (TypeError, ValueError):
                    video["view_count"] = None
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
