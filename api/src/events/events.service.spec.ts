import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { EventsService } from './events.service.js';
import { createPrismaMock, type PrismaMock } from '../testing/prisma-mock.js';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { anEvent, club, organiser } from '../testing/fixtures.js';

describe('EventsService', () => {
  let service: EventsService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const moduleRef = await Test.createTestingModule({
      providers: [EventsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(EventsService);
  });

  describe('findAll', () => {
    it('without filters: all events, soonest first', async () => {
      prisma.event.findMany.mockResolvedValue([]);
      await service.findAll();
      expect(prisma.event.findMany).toHaveBeenCalledWith({
        where: { category: undefined },
        orderBy: { startsAt: 'asc' },
      });
    });

    // TODO A3
    it('search looks in the title and the location, ignoring case and spaces around it', async () => {
  prisma.event.findMany.mockResolvedValue([]);
  await service.findAll({ search: '  lab ' });
  expect(prisma.event.findMany).toHaveBeenCalledWith({
    where: {
      category: undefined,
      OR: [
        { title: { contains: 'lab', mode: 'insensitive' } },
        { location: { contains: 'lab', mode: 'insensitive' } },
      ],
    },
    orderBy: { startsAt: 'asc' },
  });
});

it('an empty search is no search', async () => {
  prisma.event.findMany.mockResolvedValue([]);
  await service.findAll({ search: '   ' });
  const arg = prisma.event.findMany.mock.calls[0][0];
  expect(arg.where).not.toHaveProperty('OR');
});
  });

  // TODO A3
  it('create sets the organiser from the logged-in user', async () => {
  const dto = {
    title: 'Git Workshop',
    category: 'workshop' as const,
    startsAt: '2026-11-04T13:30:00.000Z',
    location: 'Lab 3',
    capacity: 30,
  };
  prisma.event.create.mockResolvedValue(anEvent());
  await service.create(dto, organiser);
  expect(prisma.event.create).toHaveBeenCalledWith({
    data: { ...dto, organiserId: organiser.id },
  });
});

  describe('update and remove: only the event’s own organiser', () => {
    // TODO A3
    it('the owner may update', async () => {
  prisma.event.findUnique.mockResolvedValue(anEvent({ organiserId: 1 }));
  prisma.event.update.mockResolvedValue(anEvent({ title: 'New title' }));
  await service.update(2, { title: 'New title' }, organiser);
  expect(prisma.event.update).toHaveBeenCalledWith({
    where: { id: 2 },
    data: { title: 'New title' },
  });
});

it('another organiser gets 403 and nothing is written', async () => {
  prisma.event.findUnique.mockResolvedValue(anEvent({ organiserId: 1 }));
  await expect(service.update(2, { title: 'X' }, club)).rejects.toThrow(
    ForbiddenException,
  );
  expect(prisma.event.update).not.toHaveBeenCalled();
});

it('a missing event is 404 before any ownership check', async () => {
  prisma.event.findUnique.mockResolvedValue(null);
  await expect(service.update(99, { title: 'X' }, club)).rejects.toThrow(
    NotFoundException,
  );
  expect(prisma.event.update).not.toHaveBeenCalled();
});

it('remove deletes the event for its owner', async () => {
  prisma.event.findUnique.mockResolvedValue(anEvent({ organiserId: 1 }));
  prisma.event.delete.mockResolvedValue(anEvent());

  await service.remove(2, organiser);

  expect(prisma.event.delete).toHaveBeenCalledWith({ where: { id: 2 } });
});
  });
});
