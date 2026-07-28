import json
import os

path = "/Users/jameshenrybaculo/.gemini/antigravity-ide/brain/f6995c9c-9317-497d-83ca-8a01e9812c4f/.system_generated/logs/transcript_full.jsonl"

def extract_earliest(target_name):
    if not os.path.exists(path):
        print(f"Path does not exist: {path}")
        return None
    with open(path, 'r', encoding='utf-8') as f:
        for idx, line in enumerate(f):
            try:
                data = json.loads(line)
                content = data.get("content", "")
                if target_name in content and "Total Lines:" in content:
                    lines = content.split('\n')
                    parsed_lines = []
                    is_recording = False
                    total_lines = None
                    for l in lines:
                        if "Total Lines:" in l:
                            total_lines = l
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
                    if len(parsed_lines) > 5:
                        print(f"Found {target_name} at line {idx} with {len(parsed_lines)} lines ({total_lines})")
                        return parsed_lines
            except Exception as e:
                pass
    return None

orig_dashboard_css = extract_earliest("dashboard_style.css")
orig_admin_css = extract_earliest("admin_dashboard_style.css")

if orig_dashboard_css:
    with open("dashboard_style_original_full.css", "w", encoding="utf-8") as f:
        f.writelines(orig_dashboard_css)
if orig_admin_css:
    with open("admin_dashboard_style_original_full.css", "w", encoding="utf-8") as f:
        f.writelines(orig_admin_css)
