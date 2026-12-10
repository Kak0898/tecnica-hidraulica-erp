import { BleClient, type BleDevice } from '@capacitor-community/bluetooth-le'
import { ConnectResult, DisconnectEvent, ImageEncoder, LabelType, NiimbotAbstractClient, PageColorType, Utils } from '@mmote/niimbluelib'
import { detectedLabelSize, type PrinterChoice } from '../../shared/inventory-print.js'

const serialService = 'e7810a71-73ae-499d-8c15-faa9aef0c3f2'

export class InventoryPrinter extends NiimbotAbstractClient {
  private device?: BleDevice
  private channel?: { service: string; characteristic: string; maxWrite: number }
  private disposed = false

  getType() { return 'th-capacitor-ble' }
  isConnected() { return !!(this.device && this.channel) }

  async connect(saved?: PrinterChoice | null) {
    await this.disconnect()
    await BleClient.initialize({ androidNeverForLocation: true })
    if (!await BleClient.isEnabled()) throw new Error('Activa Bluetooth en el SmartPDA.')
    if (this.disposed) throw new Error('Inventario está cerrado.')
    const device: BleDevice = saved ? { ...saved } : await BleClient.requestDevice({ namePrefix: 'B1' })
    if (this.disposed) throw new Error('Inventario está cerrado.')
    this.device = device
    try {
      const id = device.deviceId
      await BleClient.connect(id, () => this.markDisconnected(device), { timeout: saved ? 6500 : 12000 })
      const services = await BleClient.getServices(id)
      const service = services.find((entry) => entry.uuid.toLowerCase() === serialService)
      const characteristic = service?.characteristics.find(({ properties }) => properties.notify && properties.writeWithoutResponse)
      if (!service || !characteristic) throw new Error('La impresora no ofrece el canal Bluetooth de NIIMBOT.')
      const mtu = await BleClient.getMtu(id).catch(() => 23)
      if (this.device !== device) throw new Error('Se perdió la conexión con la B1.')
      this.channel = { service: service.uuid, characteristic: characteristic.uuid, maxWrite: Math.max(20, mtu - 3) }
      await BleClient.startNotifications(id, service.uuid, characteristic.uuid, (packet) => {
        if (this.device === device) this.processRawPacket(packet)
      })
      await this.negotiateAndGetPrinterInfo()
      if (this.getPrinterInfo().modelId !== 4096 || this.getPrintTaskType() !== 'B1') {
        throw new Error('La impresora seleccionada no es una NIIMBOT B1 estándar.')
      }
      if (!this.isConnected()) throw new Error('Se perdió la conexión con la B1.')
      return { deviceName: device.name || 'NIIMBOT B1', result: this.getPrinterInfo().connectResult ?? ConnectResult.Connected }
    } catch (error) {
      await this.disconnect()
      throw error
    }
  }

  private markDisconnected(device: BleDevice) {
    if (this.device !== device) return
    this.device = undefined
    this.channel = undefined
    this.emit('disconnect', new DisconnectEvent())
  }

  async disconnect() {
    const device = this.device
    if (!device) return
    this.markDisconnected(device)
    await BleClient.disconnect(device.deviceId).catch(() => undefined)
  }

  async dispose() {
    this.disposed = true
    await this.disconnect()
  }

  getChoice(): PrinterChoice | null {
    if (!this.isConnected() || !this.device) return null
    return { deviceId: this.device.deviceId, name: this.device.name || 'NIIMBOT B1' }
  }

  async sendRaw(data: Uint8Array, force?: boolean) {
    const send = async () => {
      const device = this.device
      const channel = this.channel
      if (!device || !channel) throw new Error('Conecta la impresora NIIMBOT B1.')
      for (let offset = 0; offset < data.length; offset += channel.maxWrite) {
        await Utils.sleep(this.packetIntervalMs)
        if (this.device !== device) throw new Error('Se perdió la conexión con la B1.')
        const chunk = data.subarray(offset, offset + channel.maxWrite)
        await BleClient.writeWithoutResponse(device.deviceId, channel.service, channel.characteristic,
          new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength), { timeout: 4000 })
      }
    }
    if (force) await send()
    else await this.mutex.runExclusive(send)
  }

  readLabelSize() {
    return this.isConnected() ? detectedLabelSize(this.getRfidInfo().paperInfo) : null
  }

  async refreshLabelSize() {
    const device = this.device
    const paperInfo = await this.protocol.getPaperInfo().catch(() => undefined)
    if (this.device !== device || !this.isConnected()) return null
    this.rfidInfo = { ...this.rfidInfo, paperInfo }
    return detectedLabelSize(paperInfo)
  }

  async printLabel(canvas: HTMLCanvasElement, copies: number) {
    if (!this.isConnected()) throw new Error('Conecta la impresora NIIMBOT B1.')
    if (!Number.isInteger(copies) || copies < 1 || copies > 10) throw new Error('Selecciona entre 1 y 10 copias.')
    const pageColor = PageColorType.SingleColor
    const image = ImageEncoder.encodeCanvas(canvas, pageColor, 'top')
    const paper = this.getRfidInfo().paperInfo
    const labelType = paper?.valid && (paper.paperType === LabelType.Black || paper.paperType === LabelType.Transparent)
      ? paper.paperType : LabelType.WithGaps
    const task = this.protocol.newPrintTask('B1', {
      labelType, totalPages: copies, density: 3, pageColor, statusTimeoutMs: 5000,
    })
    let timeout: number | undefined
    try {
      await task.printInit()
      await task.printPage(image, copies)
      await task.waitForPageFinished()
      await Promise.race([
        task.waitForFinished(),
        new Promise<never>((_, reject) => {
          timeout = window.setTimeout(() => reject(new Error('Tiempo de impresión agotado.')), 15000 + copies * 2500)
        }),
      ])
    } finally {
      window.clearTimeout(timeout)
      this.protocol.cancelStatusPoll()
      this.protocol.setDefaultPacketTimeout()
      if (this.isConnected()) await task.printEnd().catch(() => undefined)
    }
  }
}
