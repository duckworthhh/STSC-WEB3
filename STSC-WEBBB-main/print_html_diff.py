import difflib

def show_diff(orig_path, curr_path):
    print(f"=== Diff for {orig_path} vs {curr_path} ===")
    with open(orig_path, "r", encoding="utf-8") as f:
        orig = f.readlines()
    with open(curr_path, "r", encoding="utf-8") as f:
        curr = f.readlines()
    diff = difflib.unified_diff(orig, curr, fromfile="original", tofile="current", n=3)
    for line in diff:
        print(line, end="")

print("Comparing Student Dashboard HTML:")
show_diff("dashboard_original.html", "dashboard.html")

print("\n\nComparing Admin Dashboard HTML:")
show_diff("admin_dashboard_original.html", "admin_dashboard.html")
