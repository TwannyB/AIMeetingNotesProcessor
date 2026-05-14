"""
Thin wrapper around the Anthropic SDK that turns pasted meeting notes into a
structured analysis (summary / action items / deadlines / follow-up email).

Design notes
------------
We use Anthropic *tool use* with a forced tool instead of asking Claude to
"reply with JSON". By declaring a tool whose `input_schema` is the exact JSON
shape we want, and forcing Claude to call it via `tool_choice`, we get back
schema-valid JSON every time -- no prose to strip, no malformed-JSON retries.
"""

import os

import anthropic
from dotenv import load_dotenv

load_dotenv()

# A single module-level client. The SDK reads ANTHROPIC_API_KEY from the env.
_client = anthropic.Anthropic()

MODEL = "claude-sonnet-4-6"

# The tool schema *is* our output contract. Add a field here and Claude will
# start returning it; the frontend just needs to render it.
MEETING_ANALYSIS_TOOL = { 
    "name": "save_meeting_analysis",
    "description": "Save the structured analysis of the meeting notes.",
    "input_schema": {
        "type": "object",
        "properties": {
            "summary": {
                "type": "string",
                "description": "A 2-4 sentence neutral overview of what the meeting covered.",
            },
            "action_items": {
                "type": "array",
                "description": "Concrete tasks that someone committed to do.",
                "items": {
                    "type": "object",
                    "properties": {
                        "task": {"type": "string", "description": "What needs to be done."},
                        "owner": {
                            "type": "string",
                            "description": "Person responsible, or empty string if unspecified.",
                        },
                    },
                    "required": ["task", "owner"],
                },
            },
            "deadlines": {
                "type": "array",
                "description": "Dated commitments mentioned in the meeting.",
                "items": {
                    "type": "object",
                    "properties": {
                        "what": {"type": "string", "description": "The deliverable or milestone."},
                        "when": {
                            "type": "string",
                            "description": "The date or relative time mentioned (e.g. 'Friday', '2026-06-01').",
                        },
                    },
                    "required": ["what", "when"],
                },
            },
            "follow_up_email": {
                "type": "object",
                "description": "A short follow-up email recapping the meeting.",
                "properties": {
                    "subject": {"type": "string"},
                    "body": {
                        "type": "string",
                        "description": "Plain-text email body. Use \\n for line breaks.",
                    },
                },
                "required": ["subject", "body"],
            },
        },
        "required": ["summary", "action_items", "deadlines", "follow_up_email"],
    },
}

SYSTEM_PROMPT = (
    "You are an assistant that extracts structured information from meeting notes. "
    "Read the notes the user provides and call the `save_meeting_analysis` tool "
    "with a faithful summary, the action items, any deadlines, and a short "
    "follow-up email. Do not invent details that are not in the notes; if a field "
    "has no information, return an empty array or empty string."
)


def analyze_notes(notes: str) -> dict: 
    """Send `notes` to Claude and return the structured analysis as a dict."""
    response = _client.messages.create(
        model=MODEL,
        max_tokens=2048,
        system=SYSTEM_PROMPT,
        tools=[MEETING_ANALYSIS_TOOL],
        # Force Claude to call our tool -- guarantees structured output.
        tool_choice={"type": "tool", "name": "save_meeting_analysis"},
        messages=[{"role": "user", "content": notes}],
    )

    for block in response.content:
        if block.type == "tool_use" and block.name == "save_meeting_analysis":
            return block.input

    raise RuntimeError("Claude did not return a tool_use block as expected.")
