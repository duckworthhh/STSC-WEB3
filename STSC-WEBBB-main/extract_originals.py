import difflib

# Let's read the current contents of admin_dashboard.html and dashboard.html
with open("admin_dashboard.html", "r", encoding="utf-8") as f:
    curr_admin = f.readlines()

with open("dashboard.html", "r", encoding="utf-8") as f:
    curr_student = f.readlines()

# Let's read the backup/original files
try:
    with open("admin_dashboard_original.html", "r", encoding="utf-8") as f:
        orig_admin = f.readlines()
except:
    orig_admin = []

try:
    with open("dashboard_original.html", "r", encoding="utf-8") as f:
        orig_student = f.readlines()
except:
    orig_student = []

print("Lengths:", len(orig_admin), len(curr_admin), len(orig_student), len(curr_student))

# Wait, since the original files extracted from the log were too small, let's reconstruct the original files properly from the first step in the transcript!
# Step 8 and Step 13 of the transcript contain the original contents, but let's check transcript_full.jsonl for the full content of those steps.
import json
transcript_path = "/Users/jameshenrybaculo/.gemini/antigravity-ide/brain/3629220b-9c17-47fc-a310-8cadcf176a39/.system_generated/logs/transcript_full.jsonl"

def parse_full_file(target_file_name, total_lines_str):
    with open(transcript_path, 'r', encoding='utf-8') as f:
        for line in f:
            try:
                data = json.loads(line)
                if data.get("source") == "MODEL" and data.get("type") == "VIEW_FILE":
                    content = data.get("content", "")
                    if target_file_name in content and total_lines_str in content:
                        # Extract lines
                        lines = content.split('\n')
                        parsed_lines = []
                        for l in lines:
                            if ':' in l:
                                parts = l.split(':', 1)
                                try:
                                    int(parts[0].strip())
                                    parsed_lines.append(parts[1] + '\n')
                                except ValueError:
                                    pass
                        return parsed_lines
            except Exception as e:
                pass
    return None

orig_admin_lines = parse_full_file("admin_dashboard.html", "Total Lines: 2319")
orig_student_lines = parse_full_file("dashboard.html", "Total Lines: 143")

print("Reconstructed original admin lines:", len(orig_admin_lines) if orig_admin_lines else None)
print("Reconstructed original student lines:", len(orig_student_lines) if orig_student_lines else None)

if orig_admin_lines:
    with open("admin_dashboard_original.html", "w", encoding="utf-8") as f:
        f.writelines(orig_admin_lines)
    diff = difflib.unified_diff(orig_admin_lines, curr_admin, fromfile="original", tofile="current")
    with open("admin_diff.txt", "w", encoding="utf-8") as f:
        f.writelines(diff)

if orig_student_lines:
    with open("dashboard_original.html", "w", encoding="utf-8") as f:
        f.writelines(orig_student_lines)
    diff = difflib.unified_diff(orig_student_lines, curr_student, fromfile="original", tofile="current")
    with open("student_diff.txt", "w", encoding="utf-8") as f:
        f.writelines(diff)
