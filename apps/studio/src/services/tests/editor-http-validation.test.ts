import { createServices } from '../';
import { filesState } from '@/state';

import type { EditorService } from '../editor.service';

// Mock global fetch
const originalFetch = globalThis.fetch;

describe('EditorService - HTTP response validation', () => {
  let editorSvc: EditorService;

  beforeAll(async () => {
    const services = await createServices();
    editorSvc = services.editorSvc;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  describe('.importFromURL', () => {
    test('should throw an error when fetch returns 404', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        text: jest.fn().mockResolvedValue('<html>Not Found</html>'),
      });

      const pushStateSpy = jest.spyOn(globalThis.history, 'pushState');
      const url = 'https://example.com/nonexistent.yaml';
      await expect(editorSvc.importFromURL(url)).rejects.toThrow(
        `Failed to fetch ${url}: 404 Not Found`,
      );
      expect(pushStateSpy).not.toHaveBeenCalled();
    });

    test('should throw an error when fetch returns 500', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        text: jest.fn().mockResolvedValue('Server Error'),
      });

      const pushStateSpy = jest.spyOn(globalThis.history, 'pushState');
      const url = 'https://example.com/broken.yaml';
      await expect(editorSvc.importFromURL(url)).rejects.toThrow(
        `Failed to fetch ${url}: 500 Internal Server Error`,
      );
      expect(pushStateSpy).not.toHaveBeenCalled();
    });

    test('should not throw when fetch returns 200', async () => {
      const validContent = 'asyncapi: 2.6.0\ninfo:\n  title: Test\n  version: 1.0.0';
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        text: jest.fn().mockResolvedValue(validContent),
      });

      const pushStateSpy = jest.spyOn(globalThis.history, 'pushState');
      const url = 'https://example.com/valid.yaml';
      // Should not throw
      await expect(editorSvc.importFromURL(url)).resolves.not.toThrow();
      expect(pushStateSpy).toHaveBeenCalledWith(
        {},
        '',
        expect.stringContaining(`?url=${encodeURIComponent(url)}`),
      );
    });
  });

  describe('.switchToFile', () => {
    test('should throw an error and reset loading when remote $ref fetch returns 404', async () => {
      const uri = 'https://example.com/schemas/missing.json';
      filesState.getState().setProjectFiles(
        {
          [uri]: {
            uri,
            name: 'missing.json',
            content: '',
            from: 'url',
            source: uri,
            language: 'json',
            modified: false,
          },
        },
        { activeFileUri: uri, fileTreeMode: 'remote', projectRoot: 'example.com' },
      );

      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        text: jest.fn().mockResolvedValue('Not Found'),
      });

      await expect(editorSvc.switchToFile(uri)).rejects.toThrow(
        `Failed to fetch ${uri}: 404 Not Found`,
      );
      expect(filesState.getState().fileTreeLoading).toBe(false);
    });

    test('should load remote $ref content when fetch returns 200', async () => {
      const uri = 'https://example.com/schemas/user.json';
      const schemaContent = '{"type":"object"}';
      filesState.getState().setProjectFiles(
        {
          [uri]: {
            uri,
            name: 'user.json',
            content: '',
            from: 'url',
            source: uri,
            language: 'json',
            modified: false,
          },
        },
        { activeFileUri: uri, fileTreeMode: 'remote', projectRoot: 'example.com' },
      );

      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        text: jest.fn().mockResolvedValue(schemaContent),
      });

      await expect(editorSvc.switchToFile(uri)).resolves.not.toThrow();
      expect(filesState.getState().files[uri].content).toBe(schemaContent);
      expect(filesState.getState().fileTreeLoading).toBe(false);
    });
  });

  describe('.exportAsURL', () => {
    test('should throw an error when POST /share returns 500', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        text: jest.fn().mockResolvedValue('Internal Server Error'),
      });

      await expect(editorSvc.exportAsURL()).rejects.toThrow(
        'Failed to fetch /share: 500 Internal Server Error',
      );
    });

    test('should return share URL when POST /share returns 200', async () => {
      globalThis.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
        text: jest.fn().mockResolvedValue('abc123'),
      });

      await expect(editorSvc.exportAsURL()).resolves.toBe(
        `${globalThis.location.origin}/?share=abc123`,
      );
    });
  });
});
