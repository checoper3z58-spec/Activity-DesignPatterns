/**
 * VirtualMachinePackage - Producto final del patrón Builder
 * Encapsula el conjunto completo de recursos de infraestructura cloud
 * Contiene VM, Network y Disk construidos paso a paso
 */
class VirtualMachinePackage {
  /**
   * Constructor por defecto sin parámetros
   * Los recursos se asignan mediante setters desde el Builder
   */
  constructor() {
    this.vm = null;
    this.network = null;
    this.disk = null;
  }

  /**
   * Obtiene la máquina virtual del paquete
   * @returns {IVirtualMachine} - Instancia de VM
   */
  getVirtualMachine() {
    return this.vm;
  }

  /**
   * Obtiene el recurso de red del paquete
   * @returns {INetwork} - Instancia de red (VPC/VNet/Network)
   */
  getNetwork() {
    return this.network;
  }

  /**
   * Obtiene el recurso de disco del paquete
   * @returns {IDisk} - Instancia de disco (EBS/Managed Disk/Persistent Disk)
   */
  getDisk() {
    return this.disk;
  }

  /**
   * Valida que todos los recursos estén presentes y sean del mismo proveedor
   * @returns {boolean} - True si el paquete es válido
   */
  isValid() {
    if (!this.vm || !this.network || !this.disk) {
      return false;
    }

    const vmProvider = this.vm.getInfo().provider;
    const networkProvider = this.network.getInfo().provider;
    const diskProvider = this.disk.getInfo().provider;

    return vmProvider === networkProvider && vmProvider === diskProvider;
  }

  /**
   * Convierte el paquete a formato JSON serializable
   * @returns {Object} - Representación del paquete completo
   */
  toJSON() {
    return {
      virtualMachine: this.vm ? this.vm.getInfo() : null,
      network: this.network ? this.network.getInfo() : null,
      disk: this.disk ? this.disk.getInfo() : null
    };
  }
}

module.exports = VirtualMachinePackage;
