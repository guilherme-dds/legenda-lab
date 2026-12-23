import { ALL_FORMATS, BlobSource, Input } from 'mediabunny';
import { AppError } from '../core/errors';

export async function openInput(file: Blob): Promise<Input<BlobSource>> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  if (!(await input.canRead())) {
    input.dispose();
    throw new AppError('unsupported-format', 'Unrecognised media container');
  }
  return input;
}
