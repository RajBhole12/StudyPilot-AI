import { spawn } from 'node:child_process'
import process from 'node:process'

const host = '127.0.0.1'
const port = 4175
const baseUrl = `http://${host}:${port}`

function wait(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

async function waitForServer(child) {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Vite exited before it became ready (code ${child.exitCode}).`)
    try {
      const response = await fetch(baseUrl)
      if (response.ok) return
    } catch { /* Vite is still starting. */ }
    await wait(250)
  }
  throw new Error('Vite did not become ready within 30 seconds.')
}

function stopProcess(child) {
  if (child.exitCode !== null) return Promise.resolve()
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      resolve()
    }, 5_000)
    child.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
    child.kill()
  })
}

const vite = spawn(process.execPath, [
  'node_modules/vite/bin/vite.js', '--host', host, '--port', String(port), '--strictPort', '--bypass-lock',
], { stdio: 'inherit' })

let testExitCode = 1
try {
  await waitForServer(vite)
  const testProcess = spawn(process.execPath, [
    'node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2),
  ], { stdio: 'inherit' })
  testExitCode = await new Promise((resolve, reject) => {
    testProcess.once('error', reject)
    testProcess.once('exit', code => resolve(code ?? 1))
  })
} catch (error) {
  process.stderr.write(`${error.message}\n`)
} finally {
  await stopProcess(vite)
}

process.exitCode = testExitCode
