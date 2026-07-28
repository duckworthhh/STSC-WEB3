import json
import glob
import os

transcript_files = glob.glob("/Users/jameshenrybaculo/.gemini/antigravity-ide/brain/*/.system_generated/logs/transcript_full.jsonl")

current_id = "823041e0-8bea-4b36-ae6a-fc5a24f76f59"
transcript_files = [f for f in transcript_files if current_id not in f]

for path in transcript_files:
    if not os.path.exists(path):
        continue
    with open(path, 'r', encoding='utf-8') as f:
        for idx, line in enumerate(f):
            try:
                data = json.loads(line)
                content = data.get("content", "")
                if "dashboard_style.css" in content and "Total Lines:" in content:
                    lines = content.split('\n')
                    parsed_lines = []
                    is_recording = False
                    total_lines_val = None
                    for l in lines:
                        if "Total Lines:" in l:
                            total_lines_val = l
                        if "Showing lines" in l:
                            is_recording = True
                            continue
                        if is_recording:
                            if ":" in l:
                                parts = l.split(":", 1)
                                try:
                                    int(parts[0].strip())
                                    parsed_lines.append(parts[1] + "\n")
                                except ValueError:
                                    pass
                    if len(parsed_lines) > 0:
                        print(f"Path: {path}, Line: {idx}, File: dashboard_style.css, {total_lines_val}, Extracted: {len(parsed_lines)}")
                if "admin_dashboard_style.css" in content and "Total Lines:" in content:
                    lines = content.split('\n')
                    parsed_lines = []
                    is_recording = False
                    total_lines_val = None
                    for l in lines:
                        if "Total Lines:" in l:
                            total_lines_val = l
                        if "Showing lines" in l:
                            is_recording = True
                            continue
                        if is_recording:
                            if ":" in l:
                                parts = l.split(":", 1)
                                try:
                                    int(parts[0].strip())
                                    parsed_lines.append(parts[1] + "\n")
                                except ValueError:
                                    pass
                    if len(parsed_lines) > 0:
                        print(f"Path: {path}, Line: {idx}, File: admin_dashboard_style.css, {total_lines_val}, Extracted: {len(parsed_lines)}")
            except Exception as e:
                pass
