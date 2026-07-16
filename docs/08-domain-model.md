# Domain Model

## User

A registered person who can join multiple organizations.

## Organization

A tenant boundary containing members, projects and tasks.

## Membership

The relationship between a user and an organization.

Roles:

- OWNER
- ADMIN
- MEMBER

## Project

A collection of tasks belonging to one organization.

## Task

The core work item belonging to one project.

Statuses:

- TODO
- IN_PROGRESS
- DONE
- CANCELED

Priorities:

- LOW
- MEDIUM
- HIGH
- URGENT

## Comment

A discussion message attached to one task.