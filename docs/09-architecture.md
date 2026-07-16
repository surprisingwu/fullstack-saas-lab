# Architecture

## Architecture Style

Modular monolith.

## Applications

- apps/web: Next.js frontend
- apps/api: NestJS backend

## Data Storage

- PostgreSQL
- Prisma ORM

## Future Infrastructure

- Redis
- BullMQ
- WebSocket
- Object storage
- AI provider

## Core Architecture Rule

Every project, task and comment must belong to an organization.

All resource access must validate organization membership.