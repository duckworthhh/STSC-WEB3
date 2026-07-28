import json
import glob
import os

paths = glob.glob("/Users/jameshenrybaculo/.gemini/antigravity-ide/brain/*/logs/transcript_full.jsonl") + \
        glob.glob("/Users/jameshenrybaculo/.gemini/antigravity-ide/brain/*/.system_generated/logs/transcript_full.jsonl")

def search_css_by_tool_call(target_filename):
    longest = []
    longest_path = ""
    for path in paths:
        if not os.path.exists(path):
            continue
        with open(path, 'r', encoding='utf-8') as f:
            for idx, line in enumerate(f):
                try:
                    data = json.loads(line)
                    # Check if this is a tool call to view the target file
                    tool_calls = data.get("tool_calls", [])
                    matches_tool = False
                    for tc in tool_calls:
                        if tc.get("name") == "default_api:view_file" or tc.get("name") == "view_file":
                            args = tc.get("args", {})
                            abs_path = args.get("AbsolutePath", "")
                            if target_filename in abs_path:
                                matches_tool = True
                                break
                    
                    if matches_tool:
                        # The next step or the response of this step will have the content
                        # Actually, in transcript.jsonl, the response content is stored in the next step, or sometimes in the same step depending on the format.
                        # Let's search the next few lines for the content.
                        pass
                except:
                    pass
    
    # Let's do a simpler text search: check if the line content has the filename in header but ALSO has CSS-like rules (e.g. body, :root)
    # and has a substantial number of lines.
    for path in paths:
        if not os.path.exists(path):
            continue
        with open(path, 'r', encoding='utf-8') as f:
            for idx, line in enumerate(f):
                try:
                    data = json.loads(line)
                    content = data.get("content", "")
                    if target_filename in content and "Total Lines:" in content and "body {" in content:
                        lines = content.split('\n')
                        parsed_lines = []
                        is_recording = False
                        for l in lines:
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
                        if len(parsed_lines) > len(longest):
                            longest = parsed_lines
                            longest_path = f"{path} (line {idx})"
                except:
                    pass
    return longest, longest_path

dashboard_css, db_path = search_css_by_tool_call("dashboard_style.css")
admin_css, ad_path = search_css_by_tool_call("admin_dashboard_style.css")

print(f"Longest dashboard_style.css: {len(dashboard_css)} lines from {db_path}")
print(f"Longest admin_dashboard_style.css: {len(admin_css)} lines from {ad_path}")

if len(dashboard_css) > 0:
    with open("dashboard_style_longest.css", "w", encoding="utf-8") as f:
        f.writelines(dashboard_css)

if len(admin_css) > 0:
    with open("admin_dashboard_style_longest.css", "w", encoding="utf-8") as f:
        f.writelines(admin_css)
