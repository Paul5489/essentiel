import{$l as e,Vl as t,eu as n,iu as r,nu as i,ou as a,pu as o,ru as s,su as c,tu as l,uu as u}from"./EditeurTableur-Db9w6DWU.js";import{n as d}from"./dispose-C-w8zL6B.js";function f(){return`
'use strict';

// Check deflate-raw support once at startup
const hasDeflateRaw = (() => {
  try {
    new CompressionStream('deflate-raw');
    new DecompressionStream('deflate-raw');
    return true;
  } catch {
    return false;
  }
})();

const EMPTY_UINT8ARRAY = new Uint8Array(0);

/** Output exceeded the task's maxOutputLength; reported to the pool as \`limit\`. */
class LimitError extends Error {
  constructor(limit) {
    super('Decompressed output exceeds maxOutputLength (' + limit + ' bytes)');
    this.limit = limit;
  }
}

/**
 * Process data through a TransformStream (compress or decompress)
 */
async function processWithStream(stream, data, maxOutputLength) {
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();

  // Start reading output
  let firstChunk = null;
  let chunks = null;
  let produced = 0;
  const readPromise = (async () => {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) {
        continue;
      }
      produced += value.length;
      if (maxOutputLength !== undefined && produced > maxOutputLength) {
        // Stop pulling so nothing past the bound is produced or buffered.
        const limitError = new LimitError(maxOutputLength);
        reader.cancel(limitError).catch(() => {});
        throw limitError;
      }
      if (firstChunk === null) {
        firstChunk = value;
      } else if (chunks === null) {
        chunks = [firstChunk, value];
      } else {
        chunks.push(value);
      }
    }
  })();

  // Write input and close. Once the reader has failed the writes reject
  // too; the read's verdict is the one to report.
  const read = readPromise.then(() => null, err => err);
  try {
    await writer.write(data);
    await writer.close();
  } catch (err) {
    throw (await read) ?? err;
  }

  // Wait for all output
  const readError = await read;
  if (readError) throw readError;

  // Fast path for common cases
  if (firstChunk === null) return EMPTY_UINT8ARRAY;
  if (chunks === null) return firstChunk;

  // Pre-calculate total length and allocate once
  let totalLen = 0;
  for (let i = 0; i < chunks.length; i++) {
    totalLen += chunks[i].length;
  }
  const result = new Uint8Array(totalLen);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

/**
 * Streaming sessions keyed by taskId.
 * Each session keeps a transform stream open and produces output chunks as they are available.
 */
const streamingSessions = new Map();

function closeSession(taskId) {
  const session = streamingSessions.get(taskId);
  if (!session) return;
  streamingSessions.delete(taskId);
  try {
    if (session.reader) {
      session.reader.cancel();
    }
  } catch {
    // ignore
  }
  try {
    if (session.writer) {
      session.writer.abort();
    }
  } catch {
    // ignore
  }
}

// Signal ready
self.postMessage({ type: 'ready' });

// \`decoding\` is set where the failure is a decompressor refusing its input: an Error loses its class
// through postMessage, so the pool learns from \`dataError\` that the data was damaged, not the worker.
function postError(taskId, err, startTime, decoding) {
  const error = typeof err === 'string' ? err : err?.message || String(err);
  const duration = performance.now() - startTime;
  const limit = err instanceof LimitError ? err.limit : undefined;
  self.postMessage({
    type: 'error',
    taskId,
    error,
    limit,
    dataError: decoding === true && limit === undefined ? true : undefined,
    duration
  });
}

function postResult(taskId, data, startTime) {
  const duration = performance.now() - startTime;
  self.postMessage(
    { type: 'result', taskId, data, duration },
    [data.buffer]
  );
}

/**
 * Handle incoming messages
 */
self.onmessage = async function(event) {
  const msg = event.data;

  if (!msg || typeof msg.type !== 'string') {
    return;
  }

  // Handle termination request
  if (msg.type === 'terminate') {
    self.close();
    return;
  }

  // Streaming: start
  if (msg.type === 'start') {
    const { taskId, taskType, level } = msg;
    const startTime = performance.now();
    try {
      if (!hasDeflateRaw) {
        throw new Error('deflate-raw not supported in this worker');
      }
      if (typeof taskId !== 'number') {
        throw new Error('Invalid taskId');
      }
      if (streamingSessions.has(taskId)) {
        throw new Error('Streaming task already started');
      }

      const stream = taskType === 'deflate'
        ? new CompressionStream('deflate-raw')
        : taskType === 'inflate'
          ? new DecompressionStream('deflate-raw')
          : null;
      if (!stream) {
        throw new Error('Unknown task type: ' + taskType);
      }

      // Note: CompressionStream does not expose compression level.
      // We keep level for API shape parity (ignored in worker).
      void level;

      const writer = stream.writable.getWriter();
      const reader = stream.readable.getReader();

      const session = {
        writer,
        reader,
        decoding: taskType === 'inflate',
        startTime,
        closed: false,
        startedMessage: { type: 'started', taskId },
        outMessage: { type: 'out', taskId, data: null },
        ackMessage: { type: 'ack', taskId },
        doneMessage: { type: 'done', taskId, duration: 0 },
        readLoop: null
      };

      session.readLoop = (async () => {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              session.outMessage.data = value;
              self.postMessage(session.outMessage, [value.buffer]);
            }
          }
        } catch (err) {
          // Reader failures will be handled by chunk/end paths too.
        }
      })();

      streamingSessions.set(taskId, session);
      self.postMessage(session.startedMessage);
      return;
    } catch (err) {
      postError(taskId, err, startTime);
      closeSession(taskId);
      return;
    }
  }

  // Streaming: chunk
  if (msg.type === 'chunk') {
    const { taskId, data } = msg;
    const session = streamingSessions.get(taskId);
    if (!session || session.closed) {
      // If the session is gone, ignore.
      return;
    }
    try {
      await session.writer.write(data);
      self.postMessage(session.ackMessage);
    } catch (err) {
      postError(taskId, err, session.startTime, session.decoding);
      session.closed = true;
      closeSession(taskId);
    }
    return;
  }

  // Streaming: end
  if (msg.type === 'end') {
    const { taskId } = msg;
    const session = streamingSessions.get(taskId);
    if (!session || session.closed) {
      return;
    }
    session.closed = true;
    try {
      await session.writer.close();
      if (session.readLoop) {
        await session.readLoop;
      }
      session.doneMessage.duration = performance.now() - session.startTime;
      self.postMessage(session.doneMessage);
    } catch (err) {
      postError(taskId, err, session.startTime, session.decoding);
    } finally {
      closeSession(taskId);
    }
    return;
  }

  // Streaming: abort
  if (msg.type === 'abort') {
    const { taskId } = msg;
    const session = streamingSessions.get(taskId);
    if (!session) {
      return;
    }
    session.closed = true;
    closeSession(taskId);
    postError(taskId, msg.error || 'aborted', session.startTime);
    return;
  }

  // Handle task request
  if (msg.type === 'task') {
    const { taskId, taskType, data, maxOutputLength } = msg;
    const startTime = performance.now();

    try {
      if (!hasDeflateRaw) {
        throw new Error('deflate-raw not supported in this worker');
      }

      let stream;
      switch (taskType) {
        case 'deflate':
          stream = new CompressionStream('deflate-raw');
          break;
        case 'inflate':
          stream = new DecompressionStream('deflate-raw');
          break;
        default:
          throw new Error('Unknown task type: ' + taskType);
      }

      let result;
      try {
        result = await processWithStream(
          stream,
          data,
          taskType === 'inflate' ? maxOutputLength : undefined
        );
      } catch (err) {
        postError(taskId, err, startTime, taskType === 'inflate');
        return;
      }

      // Transfer the result buffer for zero-copy
      postResult(taskId, result, startTime);
    } catch (err) {
      postError(taskId, err, startTime);
    }
  }
};
`}var p=null,m=0;function h(){if(p===null){let e=f(),t=new Blob([e],{type:`text/javascript`});p=URL.createObjectURL(t)}return m++,p}function g(){if(p!==null&&--m<=0){try{URL.revokeObjectURL(p)}catch{}p=null,m=0}}function _(e){if(e.limit!==void 0)return new a(`maxOutputLength`,e.limit);let t=e.error??`Unknown worker error`;return e.dataError?new s(`Invalid DEFLATE data: ${t}`):new r(t)}var v=new Uint8Array,y=8,b={onData:e=>{},onEnd:()=>{},onError:e=>{}};function x(e){return e.byteOffset===0&&e.byteLength===e.buffer.byteLength}function S(e){return x(e)?e:e.slice()}var C=class{_taskQueueSize(){return this._taskQueue.length-this._taskQueueHead}_compactTaskQueueIfNeeded(){this._taskQueueHead>32&&this._taskQueueHead*2>=this._taskQueue.length&&(this._taskQueue.splice(0,this._taskQueueHead),this._taskQueueHead=0)}_dequeueTask(){if(this._taskQueueHead>=this._taskQueue.length)return;let e=this._taskQueue[this._taskQueueHead++];return this._compactTaskQueueIfNeeded(),e}_compactPendingStreamRequestsIfNeeded(){this._pendingStreamRequestHead>32&&this._pendingStreamRequestHead*2>=this._pendingStreamRequests.length&&(this._pendingStreamRequests.splice(0,this._pendingStreamRequestHead),this._pendingStreamRequestHead=0)}_dequeuePendingStreamRequest(){if(this._pendingStreamRequestHead>=this._pendingStreamRequests.length)return;let e=this._pendingStreamRequests[this._pendingStreamRequestHead++];return this._compactPendingStreamRequestsIfNeeded(),e}_waitForStreamSlot(e){return e.slotWaitPromise||=new Promise(t=>{e.resolveSlotWait=()=>{e.slotWaitPromise=null,e.resolveSlotWait=null,t()}}),e.slotWaitPromise}_waitForStreamDrain(e){return e.drainWaitPromise||=new Promise(t=>{e.resolveDrainWait=()=>{e.drainWaitPromise=null,e.resolveDrainWait=null,t()}}),e.drainWaitPromise}_resolveSlotWaiter(e){e.resolveSlotWait?.()}_resolveDrainWaiter(e){e.resolveDrainWait?.()}constructor(e){this._workers=new Map,this._taskQueue=[],this._taskQueueHead=0,this._pendingTasks=new Map,this._nextTaskId=1,this._nextWorkerId=1,this._terminated=!1,this._completedTasks=0,this._failedTasks=0,this._pendingStreamRequests=[],this._pendingStreamRequestHead=0,this._options=l(e),this._options.workerUrl?(this._workerUrl=this._options.workerUrl,this._useCustomUrl=!0):(this._workerUrl=h(),this._useCustomUrl=!1);for(let e=0;e<this._options.minWorkers;e++)try{this._createWorker()}catch{break}}async execute(t,i,a){if(this._terminated)throw new r(`Worker pool has been terminated`);if(!n())throw new r(`Web Workers are not supported in this environment`);if(a?.signal?.aborted)throw u();let o=this._nextTaskId++,s=a?.priority??`normal`,c=e(s);return new Promise((e,n)=>{let r={taskId:o,taskType:t,data:i,level:a?.level,maxOutputLength:a?.maxOutputLength,priority:s,priorityValue:c,resolve:e,reject:n,signal:a?.signal,allowTransfer:a?.allowTransfer,startTime:performance.now()};a?.signal&&(r.abortHandler=()=>{this._cancelTask(o)},a.signal.addEventListener(`abort`,r.abortHandler,{once:!0})),this._pendingTasks.set(o,r),this._enqueueTask(r),this._processQueue()})}getStats(){let e=this._workers.size,t=0;for(let e of this._workers.values())e.busy&&t++;return{totalWorkers:e,activeWorkers:t,idleWorkers:e-t,pendingTasks:this._taskQueueSize(),completedTasks:this._completedTasks,failedTasks:this._failedTasks}}terminate(){if(this._terminated)return;this._terminated=!0;for(let e of this._workers.values())this._terminateWorker(e);this._workers.clear();let e=new r(`Worker pool terminated`);for(let t of this._pendingTasks.values())this._cleanupTask(t),t.reject(e);this._pendingTasks.clear(),this._taskQueue.length=0,this._taskQueueHead=0,this._pendingStreamRequests.length=0,this._pendingStreamRequestHead=0,this._useCustomUrl||g()}isTerminated(){return this._terminated}_createWorker(){if(this._terminated||this._workers.size>=this._options.maxWorkers)return null;let e=this._nextWorkerId++,t;try{t=new Worker(this._workerUrl)}catch(e){throw new r(`Web Worker could not be started: ${o(e).message}`,{cause:e})}let n={id:e,worker:t,busy:!1,currentTaskId:null,idleTimer:null,streamSession:null};return t.onmessage=e=>{this._handleWorkerMessage(n,e.data)},t.onerror=e=>{this._handleWorkerError(n,e)},this._workers.set(e,n),n}_terminateWorker(e){this._clearIdleTimer(e);try{e.worker.postMessage({type:`terminate`})}catch{}try{e.worker.terminate()}catch{}this._workers.delete(e.id)}_clearIdleTimer(e){e.idleTimer!==null&&(clearTimeout(e.idleTimer),e.idleTimer=null)}_findIdleWorker(){for(let e of this._workers.values())if(!e.busy)return e}_enqueueTask(e){let t=this._taskQueue,n=e.priorityValue;this._compactTaskQueueIfNeeded();let r=this._taskQueueHead,i=t.length;for(;r<i;){let e=r+i>>>1;t[e].priorityValue>=n?r=e+1:i=e}t.splice(r,0,e)}_processQueue(){for(;!this._terminated&&this._taskQueueSize()>0;){let e=this._findIdleWorker();if(!e)try{e=this._createWorker()??void 0}catch(e){this._workers.size===0&&this._failQueuedTasks(o(e));return}if(!e)return;for(;;){let t=this._dequeueTask();if(!t)return;if(t.signal?.aborted)this._pendingTasks.delete(t.taskId),this._cleanupTask(t),t.reject(u());else{this._assignTask(e,t);break}}}}_assignTask(e,t){this._clearIdleTimer(e),e.busy=!0,e.currentTaskId=t.taskId;let n=this._options.useTransferables&&t.allowTransfer===!0,r=n?S(t.data):t.data,i={type:`task`,taskId:t.taskId,taskType:t.taskType,data:r,level:t.level,maxOutputLength:t.maxOutputLength};n?e.worker.postMessage(i,[r.buffer]):e.worker.postMessage(i)}_handleWorkerMessage(e,n){if(n.type!==`ready`){if(e.streamSession){let t=e.streamSession;switch(n.type){case`started`:if(n.taskId!==t.taskId)return;t.startReady=!0,t.resolveStart?.(),t.resolveStart=null,t.rejectStart=null;return;case`out`:if(n.taskId!==t.taskId)return;t.onData(n.data);return;case`ack`:if(n.taskId!==t.taskId)return;t.inflightChunkCount>0&&t.inflightChunkCount--,this._resolveSlotWaiter(t),t.inflightChunkCount===0&&t.resolveDrainWait&&this._resolveDrainWaiter(t);return;case`done`:if(n.taskId!==t.taskId)return;t.ended=!0,t.inflightChunkCount=0,t.startReady=!0,t.resolveStart?.(),t.resolveStart=null,t.rejectStart=null,this._resolveSlotWaiter(t),this._resolveDrainWaiter(t),this._completedTasks++,t.onEnd(),e.streamSession=null,this._workerBecameIdle(e);return;case`error`:{if(n.taskId!==t.taskId)return;if(!t.startReady){this._failStreamStart(e,new c(n.error??`Worker failed to start the stream`),!1);return}let r=_(n);t.ended=!0,t.inflightChunkCount=0,t.startReady=!0,t.rejectStart?.(r),t.resolveStart=null,t.rejectStart=null,this._resolveSlotWaiter(t),this._resolveDrainWaiter(t),this._failedTasks++,t.onError(r),e.streamSession=null,this._workerBecameIdle(e);return}}}switch(n.type){case`result`:case`error`:{let r=n.taskId;if(typeof r!=`number`)return;let i=this._pendingTasks.get(r);if(!i){this._workerBecameIdle(e);return}if(this._pendingTasks.delete(r),this._cleanupTask(i),n.type===`result`){this._completedTasks++;let e=n.duration??performance.now()-i.startTime;i.resolve({data:t(n.data),duration:e})}else this._failedTasks++,i.reject(_(n));this._workerBecameIdle(e);return}default:return}}}_handleWorkerError(e,t){let n=e.currentTaskId,i=e.streamSession;if(this._terminateWorker(e),n!==null){let e=this._pendingTasks.get(n);e&&(this._pendingTasks.delete(n),this._cleanupTask(e),this._failedTasks++,e.reject(new r(t.message||`Worker error`)))}if(i&&!i.startReady)i.ended=!0,i.rejectStart?.(new c(t.message||`Worker terminated before the stream started`)),i.rejectStart=null,i.resolveStart=null,this._resolveSlotWaiter(i),this._resolveDrainWaiter(i),e.streamSession=null;else if(i){let n=new r(t.message||`Worker terminated unexpectedly`);i.ended=!0,i.rejectStart?.(n),i.rejectStart=null,i.resolveStart=null,this._resolveSlotWaiter(i),this._resolveDrainWaiter(i);try{i.onError(n)}catch{}e.streamSession=null}this._processQueue()}_workerBecameIdle(e){if(e.busy=!1,e.currentTaskId=null,this._pendingStreamRequestHead<this._pendingStreamRequests.length){let t=this._dequeuePendingStreamRequest();if(t){t(e);return}}this._taskQueueSize()>0?this._processQueue():this._workers.size>this._options.minWorkers&&this._options.idleTimeout>0&&(e.idleTimer=setTimeout(()=>{!e.busy&&this._workers.size>this._options.minWorkers&&!this._terminated&&this._terminateWorker(e)},this._options.idleTimeout))}openStream(e,t=b){if(this._terminated)throw new r(`Worker pool has been terminated`);if(!n())throw new r(`Web Workers are not supported in this environment`);let i=this._nextTaskId++,a=t.allowTransfer===!0,s=this._options.useTransferables&&a,l=s?S:e=>e,u=s?(e,t,n)=>{e.postMessage(t,[n.buffer])}:(e,t,n)=>{e.postMessage(t)},d=null,f=null,p=null,m=async()=>{if(d)return d;if(p)return p;p=(async()=>{let n=this._findIdleWorker();if(!n)try{n=this._createWorker()??void 0}catch(e){throw new c(o(e).message,{cause:e})}return n?(d=n,this._bindStreamSession(d,i,e,t.level,t),f=d.streamSession,this._startStreamSession(d),d):(d=await new Promise(e=>{this._pendingStreamRequests.push(e)}),this._bindStreamSession(d,i,e,t.level,t),f=d.streamSession,this._startStreamSession(d),d)})();try{return await p}finally{p=null}};m().catch(()=>{});let h=(e,t,n)=>{let r=l(n),i=t.chunkMessage;i.data=r,u(e.worker,i,r)},g=(e,t,n)=>{if(t.inflightChunkCount>=y)return this._waitForStreamSlot(t).then(()=>{t.ended||(t.inflightChunkCount++,h(e,t,n))});t.inflightChunkCount++,h(e,t,n)};return{write:async e=>{if(e.byteLength===0)return;let t=d??await m(),n=f;if(n&&!n.startReady&&await n.startPromise,!n||n.ended)throw new r(`Streaming session is not active`);n.writeChain=n.writeChain.then(()=>{if(!n.ended)return n.startReady?g(t,n,e):n.startPromise.then(()=>{if(!n.ended)return g(t,n,e)})}),await n.writeChain},end:async()=>{let e=await m(),t=f;t&&!t.startReady&&await t.startPromise,t&&!t.ended&&(await t.writeChain,t.inflightChunkCount>0&&await this._waitForStreamDrain(t),t.ended=!0,e.worker.postMessage(t.endMessage))},abort:e=>{m().then(t=>{let n=t.streamSession;if(!n||n!==f)return;let r=n.abortMessage;r.error=e,t.worker.postMessage(r)},()=>{})}}}_bindStreamSession(e,t,n,r,i){this._clearIdleTimer(e),e.busy=!0,e.currentTaskId=t;let a=null,o=null,s=new Promise((e,t)=>{a=e,o=t}),l=setTimeout(()=>{this._failStreamStart(e,new c(`Worker stream did not start within ${this._options.streamStartTimeout} ms`),!0)},this._options.streamStartTimeout);s.then(()=>clearTimeout(l),()=>clearTimeout(l)),e.streamSession={taskId:t,taskType:n,startTime:performance.now(),started:!1,startReady:!1,startPromise:s,resolveStart:a,rejectStart:o,level:r,writeChain:Promise.resolve(),inflightChunkCount:0,slotWaitPromise:null,resolveSlotWait:null,drainWaitPromise:null,resolveDrainWait:null,chunkMessage:{type:`chunk`,taskId:t,data:v},startMessage:{type:`start`,taskId:t,taskType:n,level:r},endMessage:{type:`end`,taskId:t},abortMessage:{type:`abort`,taskId:t,error:void 0},ended:!1,onData:i.onData,onEnd:i.onEnd,onError:i.onError}}_failStreamStart(e,t,n){let r=e.streamSession;!r||r.startReady||r.ended||(r.ended=!0,r.rejectStart?.(t),r.rejectStart=null,r.resolveStart=null,this._resolveSlotWaiter(r),this._resolveDrainWaiter(r),this._failedTasks++,e.streamSession=null,n?(this._terminateWorker(e),this._processQueue()):this._workerBecameIdle(e))}_startStreamSession(e){let t=e.streamSession;t&&!t.started&&(t.started=!0,e.worker.postMessage(t.startMessage))}_cancelTask(e){let t=this._pendingTasks.get(e);if(!t)return;this._pendingTasks.delete(e),this._cleanupTask(t);let n=-1;for(let t=this._taskQueueHead;t<this._taskQueue.length;t++)if(this._taskQueue[t].taskId===e){n=t;break}n>=0&&this._taskQueue.splice(n,1),t.reject(u())}_failQueuedTasks(e){for(let t=this._dequeueTask();t;t=this._dequeueTask())this._pendingTasks.delete(t.taskId),this._cleanupTask(t),this._failedTasks++,t.reject(e)}_cleanupTask(e){e.abortHandler&&e.signal&&e.signal.removeEventListener(`abort`,e.abortHandler)}async executeBatch(e){let t=Array(e.length);for(let n=0;n<e.length;n++){let r=e[n];t[n]=this.execute(r.taskType,r.data,r.options)}return Promise.all(t)}},w=null;function T(e){return(!w||w.isTerminated())&&(w=new C(e)),w}function E(e){if(e!==void 0&&w&&!w.isTerminated())throw new i(`options`,`Compression.Workers.getDefaultPool: options configure the default pool only when it is created, and it already exists; call Compression.Workers.terminateDefaultPool() first, or build a dedicated new Compression.Workers.Pool(options)`);return T(e)}function D(){w&&=(w.terminate(),null)}async function O(e,n){let r=await T().execute(`deflate`,e,n);return t(r.data)}async function k(e,n){let r=await T().execute(`inflate`,e,n);return t(r.data)}async function A(e,t){let n=Array(t.length);for(let r=0;r<t.length;r++){let i=t[r];n[r]={taskType:e,data:i.data,options:i.options}}let r=await T().executeBatch(n),i=Array(r.length);for(let e=0;e<r.length;e++)i[e]=r[e].data;return i}async function j(e){return A(`deflate`,e)}async function M(e){return A(`inflate`,e)}d(C.prototype,function(){this.terminate()});export{c as ArchiveWorkerStreamStartError,C as WorkerPool,j as deflateBatchWithPool,O as deflateWithPool,E as getDefaultPool,T as getDefaultWorkerPool,n as hasWorkerSupport,M as inflateBatchWithPool,k as inflateWithPool,D as terminateDefaultWorkerPool};