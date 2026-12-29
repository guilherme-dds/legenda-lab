import { ALL_FORMATS, BlobSource, Input, type Source } from 'mediabunny';
import { AppError } from '@/core/errors';
import { createLocalSource } from './local-source';
import type { LocalVideo } from './video-file';

export async function openInput(file: Blob | LocalVideo): Promise<Input<Source>> {
  const source = file instanceof Blob ? new BlobSource(file) : createLocalSource(file);
  const input = new Input({ source, formats: ALL_FORMATS });
  if (!(await input.canRead())) {
    input.dispose();
    throw new AppError('unsupported-format', 'Unrecognised media container');
  }
  return input;
}
