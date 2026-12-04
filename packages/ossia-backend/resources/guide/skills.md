# Managing skills

Only change skills when the user requests it. `ossia_skills_list` lists enabled
skills without their instructions by default. Set `filter` to `disabled` to list
disabled and unadded built-in skills, or `all` to list the complete catalog.
`ossia_skills_read` accepts `{"id":"…"}` and returns the full SKILL.md and
`contentHash`; unadded built-ins can also be read. Use `ossia_skills_change` to
add an embedded skill with
`{"action":"add","id":"…"}`, create a custom skill with `action:"create"`,
`title`, `description` and `body`, or set its state with
`{"action":"set-enabled","id":"…","enabled":false}`. Create generates a
stable ID; use the returned ID for future operations.

To edit, first read the skill, then send `action:"update"`, `id`,
`expectedContentHash`, and any of `title`, `description`, or `body`. To delete,
send `action:"delete"`, `id`, and `expectedContentHash`. If the content changed,
read it again before deciding what to do. Deletion removes the entire
Ossia-managed directory, including any additional files. These tools only edit
SKILL.md; they do not manage auxiliary files or external skill directories.
