import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { AppEventEmitterService } from '@/common/event-emitter.service';
import * as requestContext from '@/common/request-context/request-context';
import { EVENTS } from '@/common/constants/events.constants';

describe('AppEventEmitterService', () => {
  let service: AppEventEmitterService;
  let eventEmitter: { emit: jest.Mock };

  beforeEach(async () => {
    eventEmitter = { emit: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [AppEventEmitterService, { provide: EventEmitter2, useValue: eventEmitter }],
    }).compile();

    service = module.get<AppEventEmitterService>(AppEventEmitterService);
  });

  afterEach(() => jest.restoreAllMocks());

  describe('emit', () => {
    it('delegates to the underlying EventEmitter2', () => {
      service.emit(EVENTS.AUDIT_LOG, { data: 'value' });

      expect(eventEmitter.emit).toHaveBeenCalledWith(EVENTS.AUDIT_LOG, { data: 'value' });
    });
  });

  describe('emitAuditLog', () => {
    it('emits on the AUDIT_LOG event channel', () => {
      const input = {
        userId: 'user-1',
        action: 'DELETE_STATUS',
        workspaceId: 'workspace-1',
        entityId: 'e1',
        entity: 'Status',
        description: 'Status deleted',
      } as const;

      service.emitAuditLog(input);

      expect(eventEmitter.emit).toHaveBeenCalledWith(EVENTS.AUDIT_LOG, {
        ...input,
        ipAddress: null,
        userAgent: null,
      });
    });

    it('adds the IP and user agent of the current request', () => {
      jest
        .spyOn(requestContext, 'getRequestInfo')
        .mockReturnValue({ ipAddress: '203.0.113.7', userAgent: 'Taskly/1.0' });

      service.emitAuditLog({
        userId: 'user-1',
        action: 'LOGIN_USER',
        entityId: 'user-1',
        entity: 'User',
        description: '@johndoe signed in',
      });

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        EVENTS.AUDIT_LOG,
        expect.objectContaining({ ipAddress: '203.0.113.7', userAgent: 'Taskly/1.0' }),
      );
    });

    describe('with snapshots', () => {
      const comment = { content: 'Looks good', taskId: 'task-1' };
      const log = {
        userId: 'user-1',
        entityId: 'comment-1',
        entity: 'Comment',
        workspaceId: 'workspace-1',
        description: 'Comment changed',
      } as const;

      it('keeps only the changed fields of an update', () => {
        service.emitAuditLog({
          ...log,
          action: 'UPDATE_COMMENT',
          before: comment,
          after: { ...comment, content: 'Updated' },
        });

        expect(eventEmitter.emit).toHaveBeenCalledWith(
          EVENTS.AUDIT_LOG,
          expect.objectContaining({
            before: { content: 'Looks good' },
            after: { content: 'Updated' },
          }),
        );
      });

      it('logs nothing when an update changed nothing', () => {
        service.emitAuditLog({
          ...log,
          action: 'UPDATE_COMMENT',
          before: comment,
          after: { ...comment },
        });

        expect(eventEmitter.emit).not.toHaveBeenCalled();
      });

      it('keeps the whole snapshot of a creation', () => {
        service.emitAuditLog({ ...log, action: 'CREATE_COMMENT', after: comment });

        expect(eventEmitter.emit).toHaveBeenCalledWith(
          EVENTS.AUDIT_LOG,
          expect.objectContaining({ after: comment }),
        );
      });

      it('keeps the whole snapshot of a removal', () => {
        service.emitAuditLog({
          ...log,
          action: 'INACTIVATE_COMMENT',
          before: comment,
          after: null,
        });

        expect(eventEmitter.emit).toHaveBeenCalledWith(
          EVENTS.AUDIT_LOG,
          expect.objectContaining({ before: comment, after: null }),
        );
      });
    });
  });
});
