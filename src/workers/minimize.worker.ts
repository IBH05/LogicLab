import { createMinimizeHandler, type WorkerReply, type WorkerRequest } from './minimizeProtocol';

const port = self as unknown as {
  postMessage(message: WorkerReply): void;
  onmessage: (event: MessageEvent<WorkerRequest>) => void;
};
const handle = createMinimizeHandler(reply => port.postMessage(reply));
port.onmessage = event => { void handle(event.data); };
