import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));
const output = path.resolve(directory, '../docs/media/deploytrack-demo.webm');
const preview = path.resolve(directory, '../docs/screenshots/command-center.png');
const mobilePreview = path.resolve(directory, '../docs/screenshots/command-center-mobile.png');
const changePreview = path.resolve(directory, '../docs/screenshots/change-control.png');
const targets = await fetch('http://127.0.0.1:9223/json/list').then((response) => response.json());
const target = targets.find((item) => item.type === 'page');
if (!target) throw new Error('No Chrome page is available on the local DevTools port 9223.');

const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});
let messageId = 0;
const pending = new Map();
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  }
});
function command(method, params = {}) {
  const id = ++messageId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const response = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.text);
  return response.result?.value;
}
const pause = (milliseconds = 900) => new Promise((resolve) => setTimeout(resolve, milliseconds));
async function waitFor(expression, attempts = 30) {
  for (let index = 0; index < attempts; index += 1) {
    if (await evaluate(expression)) return;
    await pause(250);
  }
  throw new Error(`Timed out waiting for browser state: ${expression}`);
}
async function capture(title, subtitle) {
  await pause(850);
  const shot = await command('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  frames.push({ title, subtitle, image: shot.data });
}
function setValue(selector, value) {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`Missing form control: ${selector}`);
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, 'value').set.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}
function clickNavigation(label) {
  const button = [...document.querySelectorAll('.sidebar nav button')].find((item) => item.textContent.trim().startsWith(label));
  if (!button) throw new Error(`Navigation item not found: ${label}`);
  button.click();
}
const frames = [];

await command('Page.enable');
await command('Runtime.enable');
await command('Storage.clearDataForOrigin', { origin: 'http://localhost:5050', storageTypes: 'local_storage' });
await command('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await command('Page.navigate', { url: 'http://localhost:5050' });
await waitFor('document.querySelector(".command-center") !== null || document.querySelector("input[name=email]") !== null');
if (await evaluate('document.querySelector("input[name=email]") !== null')) {
  await evaluate(`(${setValue.toString()})('input[name=email]', 'admin@deploytrack.dev'); (${setValue.toString()})('input[name=password]', 'DeployTrack2026!'); document.querySelector('.auth-card form').requestSubmit()`);
}
await waitFor('document.querySelector(".command-center") !== null');
await pause(1100);
await capture('Command center', 'A review backlog, service posture, release outcomes, and incident response in one view.');

await evaluate(`(${setValue.toString()})('input[aria-label="Search services, releases, and incidents"]', 'Payment'); document.querySelector('input[aria-label="Search services, releases, and incidents"]').focus()`);
await waitFor('document.querySelectorAll(".global-search-results button").length > 0');
await capture('Global search', 'Find services, release versions, commits, incidents, and proposed changes with Ctrl+K.');
await evaluate('document.querySelector(".global-search-results button").click()');
await waitFor('document.querySelector(".records-surface") !== null');
await capture('Service search', 'Open an operating record directly from global search.');

await evaluate(`(${clickNavigation.toString()})('Services')`);
await waitFor('document.querySelector(".records-surface") !== null');
await capture('Service catalog', 'Keep repository and technology context beside the systems under change.');

await evaluate(`(${clickNavigation.toString()})('Change control')`);
await waitFor('document.querySelectorAll(".change-list-item").length > 0');
await waitFor('document.querySelector(".risk-assessment") !== null');
await capture('Change review', 'The review queue brings the scheduled window, impact, owner, and risk into focus.');
await capture('Risk assessment', 'Risk is calculated from the production target, change type, validation evidence, and service history.');
await evaluate(`document.querySelector('.change-page-heading .button').click()`);
await waitFor('document.querySelector(".change-form-dialog") !== null');
await evaluate(`(${setValue.toString()})('input[name=title]', 'Rotate the public signing key'); (${setValue.toString()})('select[name=service]', [...document.querySelectorAll('.change-form-dialog select[name=service] option')].find(option => option.textContent === 'Identity Platform').value); (${setValue.toString()})('select[name=environment]', 'production'); (${setValue.toString()})('select[name=category]', 'security'); (${setValue.toString()})('select[name=impact]', 'high'); (${setValue.toString()})('textarea[name=summary]', 'Replace the public signing key, validate token acceptance, and maintain a rollback window for active sessions.'); (${setValue.toString()})('textarea[name=rollbackPlan]', 'Restore the previous key, return traffic to the last stable release, and verify the authentication failure rate returns to baseline.');`);
await evaluate(`for (const item of document.querySelectorAll('.controls-fieldset input')) { item.checked = true; item.dispatchEvent(new Event('change', { bubbles: true })); }`);
await capture('Change proposal', 'Scope, release controls, and a verified recovery path are recorded before submission.');
await evaluate("document.querySelector('.change-form-dialog .icon-button').click()");
await waitFor('document.querySelector(".change-form-dialog") === null');
await evaluate(`(${setValue.toString()})('.decision-panel textarea', 'Risk drivers, validation evidence, and rollback path reviewed.'); document.querySelector('.decision-panel .button-primary').click()`);
await waitFor('document.querySelector(".change-notice") !== null');
await evaluate(`(${setValue.toString()})('.change-filters select', 'approved')`);
await waitFor('document.querySelector(".change-list-item") !== null && document.querySelector(".change-detail")?.textContent.includes("Reviewer note")');
await capture('Approval record', 'An independent decision and reviewer rationale stay attached to the proposal.');

await evaluate(`(${clickNavigation.toString()})('Deployments')`);
await waitFor('document.querySelector(".records-surface") !== null');
await capture('Release register', 'Review versioned changes across development, staging, and production.');
await evaluate(`[...document.querySelectorAll('.records-actions button')].find((button) => button.textContent.includes('New release')).click()`);
await waitFor('document.querySelector(".dialog") !== null');
await evaluate(`(${setValue.toString()})('input[name=version]', '2.5.1'); (${setValue.toString()})('select[name=service]', [...document.querySelectorAll('select[name=service] option')].find((option) => option.textContent === 'API Gateway').value); (${setValue.toString()})('input[name=commitSha]', 'a8c4d21'); (${setValue.toString()})('select[name=environment]', 'staging'); (${setValue.toString()})('textarea[name=notes]', 'Timeout budget updated and smoke checks passed.')`);
await capture('Release record', 'Record the version, target environment, commit, and verification notes.');
await evaluate('document.querySelector(".dialog form").requestSubmit()');
await waitFor('document.querySelector(".dialog") === null');

await evaluate(`(${clickNavigation.toString()})('Incidents')`);
await waitFor('document.querySelector(".records-surface") !== null');
await capture('Incident response', 'Triage severity and connect the response to the service and release involved.');
await evaluate(`[...document.querySelectorAll('.records-actions button')].find((button) => button.textContent.includes('New incident')).click()`);
await waitFor('document.querySelector(".dialog") !== null');
await evaluate(`(${setValue.toString()})('select[name=service]', [...document.querySelectorAll('select[name=service] option')].find((option) => option.textContent === 'API Gateway').value); (${setValue.toString()})('select[name=relatedDeployment]', [...document.querySelectorAll('select[name=relatedDeployment] option')].find((option) => option.textContent.includes('2.5.1')).value); (${setValue.toString()})('input[name=title]', 'Staging checkout latency'); (${setValue.toString()})('select[name=severity]', 'high'); (${setValue.toString()})('textarea[name=description]', 'Checkout requests exceeded the service latency objective after the latest release.')`);
await capture('Linked incident', 'Capture customer impact with a direct link to the release under investigation.');
await evaluate('document.querySelector(".dialog form").requestSubmit()');
await waitFor('document.querySelector(".dialog") === null');

await evaluate(`(${clickNavigation.toString()})('Operations history')`);
await waitFor('document.querySelectorAll(".change-log-row").length >= 2');
await capture('Operations history and CSV export', 'Review release and incident records, then export the filtered history as a protected CSV.');

await evaluate(`(${clickNavigation.toString()})('Command center')`);
await waitFor('document.querySelector(".command-center") !== null');
await capture('Operating view', 'The command center reflects saved review, release, and incident records.');

const payload = JSON.stringify(frames);
const recorder = `async (frames) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1920; canvas.height = 1080;
  const context = canvas.getContext('2d');
  const stream = canvas.captureStream(24);
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' });
  const chunks = [];
  recorder.addEventListener('dataavailable', event => { if (event.data.size) chunks.push(event.data); });
  const stopped = new Promise(resolve => recorder.addEventListener('stop', resolve, { once: true }));
  recorder.start(500);
  for (let index = 0; index < frames.length; index += 1) {
    const frame = frames[index];
    const image = new Image();
    image.src = 'data:image/png;base64,' + frame.image;
    await image.decode();
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const gradient = context.createLinearGradient(0, 820, 0, 1080);
    gradient.addColorStop(0, 'rgba(13, 20, 33, 0)');
    gradient.addColorStop(.28, 'rgba(13, 20, 33, .82)');
    gradient.addColorStop(1, 'rgba(13, 20, 33, .94)');
    context.fillStyle = gradient; context.fillRect(0, 820, 1920, 260);
    context.fillStyle = '#858af4'; context.fillRect(92, 883, 3, 72);
    context.fillStyle = '#c0c6d3'; context.font = '600 16px Segoe UI';
    context.fillText('DEPLOYTRACK  /  ENGINEERING OPERATIONS', 116, 900);
    context.fillStyle = '#ffffff'; context.font = '650 30px Segoe UI';
    context.fillText(frame.title, 116, 944);
    context.fillStyle = '#d0d6e2'; context.font = '400 16px Segoe UI';
    context.fillText(frame.subtitle, 116, 973);
    context.fillStyle = '#fff'; context.font = '600 13px Segoe UI';
    context.fillText(String(index + 1).padStart(2, '0') + ' / ' + String(frames.length).padStart(2, '0'), 1785, 930);
    context.fillStyle = 'rgba(255,255,255,.22)'; context.fillRect(1785, 951, 74, 3);
    context.fillStyle = '#858af4'; context.fillRect(1785, 951, 74 * ((index + 1) / frames.length), 3);
    await new Promise(resolve => setTimeout(resolve, 2800));
  }
  recorder.stop();
  await stopped;
  const blob = new Blob(chunks, { type: 'video/webm' });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let start = 0; start < bytes.length; start += 0x8000) binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  stream.getTracks().forEach(track => track.stop());
  return btoa(binary);
}`;
const result = await evaluate(`(${recorder})(${payload})`);
await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, Buffer.from(result, 'base64'));
await fs.writeFile(preview, Buffer.from(frames[0].image, 'base64'));
const changeFrame = frames.find(frame => frame.title === 'Risk assessment');
if (changeFrame) await fs.writeFile(changePreview, Buffer.from(changeFrame.image, 'base64'));
await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await pause(500);
const mobileShot = await command('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
await fs.writeFile(mobilePreview, Buffer.from(mobileShot.data, 'base64'));
console.log(`Recorded ${frames.length} scenes to ${output}`);
socket.close();
