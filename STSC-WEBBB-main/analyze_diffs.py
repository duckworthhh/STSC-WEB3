with open("student_diff.txt", "r") as f:
    student_lines = f.readlines()

print("Student Diff Summary:")
for line in student_lines[:50]:
    print(line, end="")

print("\n...\n")

with open("admin_diff.txt", "r") as f:
    admin_lines = f.readlines()

print("Admin Diff Summary:")
for line in admin_lines[:50]:
    print(line, end="")
