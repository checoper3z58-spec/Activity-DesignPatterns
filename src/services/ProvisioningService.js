const supabase = require('../config/database');
const AWSFactory = require('../factories/AWSFactory');
const AzureFactory = require('../factories/AzureFactory');
const GCPFactory = require('../factories/GCPFactory');
const OnPremiseFactory = require('../factories/OnPremiseFactory');
const ProvisioningResult = require('../models/ProvisioningResult');
const Logger = require('./Logger');
const Director = require('../directors/Director');
const AWSVirtualMachineBuilder = require('../builders/AWSVirtualMachineBuilder');
const AzureVirtualMachineBuilder = require('../builders/AzureVirtualMachineBuilder');
const GCPVirtualMachineBuilder = require('../builders/GCPVirtualMachineBuilder');
const OnPremiseVirtualMachineBuilder = require('../builders/OnPremiseVirtualMachineBuilder');

/**
 * ProvisioningService - Servicio principal de aprovisionamiento de recursos cloud
 *
 * Aplica patrones de diseño y principios SOLID:
 * - Abstract Factory: crea familias de recursos relacionados (VM + Red + Disco)
 * - Builder + Director: construcción paso a paso de VMs con configuraciones predefinidas
 * - MVC: gestiona la lógica de negocio (capa de servicio)
 * - Single Responsibility: gestiona únicamente el aprovisionamiento
 * - Open/Closed: extensible a nuevos proveedores sin modificar código existente
 * - Dependency Inversion: depende de abstracciones (AbstractFactory, IVirtualMachineBuilder)
 */
class ProvisioningService {
  constructor() {
    // Registro de factories por proveedor (Abstract Factory)
    this.factories = {
      aws: new AWSFactory(),
      azure: new AzureFactory(),
      gcp: new GCPFactory(),
      onpremise: new OnPremiseFactory()
    };

    // Registro de builders por proveedor (Builder Pattern)
    this.builders = {
      aws: new AWSVirtualMachineBuilder(),
      azure: new AzureVirtualMachineBuilder(),
      gcp: new GCPVirtualMachineBuilder(),
      onpremise: new OnPremiseVirtualMachineBuilder()
    };

    // Director para orquestar la construcción (Director Pattern)
    this.director = new Director(null);
  }

  /**
   * Aprovisiona una familia completa de recursos (VM + Red + Disco)
   * Garantiza consistencia: todos los recursos pertenecen al mismo proveedor
   *
   * @param {string} provider - Proveedor de nube (aws, azure, gcp, onpremise)
   * @param {Object} params - Parámetros para VM, red y disco
   * @param {Object} params.vm - Parámetros de la máquina virtual
   * @param {Object} params.network - Parámetros de red
   * @param {Object} params.disk - Parámetros de disco
   * @returns {Promise<ProvisioningResult>}
   */
  async provision(provider, params) {
    Logger.logRequest(provider, params);

    try {
      const factory = this.factories[provider.toLowerCase()];

      if (!factory) {
        throw new Error(`Proveedor '${provider}' no soportado`);
      }

      // Validar que existan los parámetros para los tres recursos
      if (!params.vm || !params.network || !params.disk) {
        throw new Error('Se requieren parámetros para VM, Network y Disk');
      }

      // Crear familia de recursos usando Abstract Factory
      // Garantiza que VM, red y disco sean compatibles entre sí
      const vm = factory.createVirtualMachine(params.vm);
      const network = factory.createNetwork(params.network);
      const disk = factory.createDisk(params.disk);

      // Guardar todos los recursos en la base de datos
      await this.saveResourceFamily(vm, network, disk);

      const result = new ProvisioningResult(
        'success',
        vm.getId(),
        provider,
        new Date()
      );

      // Obtener ID de la VM en la base de datos para logging
      const { data: vmData } = await supabase
        .from('virtual_machines')
        .select('id')
        .eq('vm_id', vm.getId())
        .maybeSingle();

      await Logger.logResult(result, vmData?.id, params);

      return result;

    } catch (error) {
      const result = new ProvisioningResult(
        'error',
        null,
        provider,
        new Date(),
        error.message
      );

      await Logger.logResult(result, null, params);

      return result;
    }
  }

  /**
   * Guarda la familia completa de recursos en la base de datos
   * Garantiza atomicidad: si falla alguna inserción, se lanza error
   *
   * @param {IVirtualMachine} vm - Instancia de máquina virtual
   * @param {INetwork} network - Instancia de red
   * @param {IDisk} disk - Instancia de disco
   * @private
   */
  async saveResourceFamily(vm, network, disk) {
    // Insertar máquina virtual
    const { error: vmError } = await supabase
      .from('virtual_machines')
      .insert(vm.toJSON());

    if (vmError) {
      throw new Error(`Error al guardar VM: ${vmError.message}`);
    }

    // Insertar red
    const { error: networkError } = await supabase
      .from('networks')
      .insert(network.toJSON());

    if (networkError) {
      throw new Error(`Error al guardar Network: ${networkError.message}`);
    }

    // Insertar disco
    const { error: diskError } = await supabase
      .from('disks')
      .insert(disk.toJSON());

    if (diskError) {
      throw new Error(`Error al guardar Disk: ${diskError.message}`);
    }
  }

  /**
   * Obtiene todas las máquinas virtuales
   * @returns {Promise<Array>}
   */
  async getAllVMs() {
    const { data, error } = await supabase
      .from('virtual_machines')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Error al obtener VMs: ${error.message}`);
    }

    return data;
  }

  /**
   * Obtiene una máquina virtual por su ID
   * @param {string} vmId - ID de la máquina virtual
   * @returns {Promise<Object>}
   */
  async getVMById(vmId) {
    const { data, error } = await supabase
      .from('virtual_machines')
      .select('*')
      .eq('vm_id', vmId)
      .maybeSingle();

    if (error) {
      throw new Error(`Error al obtener VM: ${error.message}`);
    }

    if (!data) {
      throw new Error(`VM con ID '${vmId}' no encontrada`);
    }

    return data;
  }

  /**
   * Obtiene los logs de aprovisionamiento
   * @returns {Promise<Array>}
   */
  async getLogs() {
    const { data, error } = await supabase
      .from('provisioning_logs')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(100);

    if (error) {
      throw new Error(`Error al obtener logs: ${error.message}`);
    }

    return data;
  }

  /**
   * Aprovisiona una VM usando el patrón Builder + Director
   * Método recomendado para crear VMs con configuraciones predefinidas
   *
   * @param {string} provider - Proveedor (aws, azure, gcp, onpremise)
   * @param {string} vmType - Tipo de VM (standard, memory-optimized, compute-optimized)
   * @param {string} size - Tamaño (small, medium, large)
   * @param {Object} optionalParams - Parámetros opcionales (firewallRules, publicIP, iops, keyPairName)
   * @returns {Promise<ProvisioningResult>}
   */
  async provisionWithBuilder(provider, vmType, size, optionalParams = {}) {
    Logger.logRequest(provider, { vmType, size, ...optionalParams });

    try {
      const providerLower = provider.toLowerCase();
      const builder = this.builders[providerLower];

      if (!builder) {
        throw new Error(`Proveedor '${provider}' no soportado`);
      }

      // Configurar el builder en el director
      this.director.setBuilder(builder);

      // Construir VM según el tipo usando el Director
      let vmPackage;
      switch (vmType.toLowerCase()) {
        case 'standard':
          vmPackage = this.director.constructStandardVM(providerLower, size, optionalParams);
          break;
        case 'memory-optimized':
          vmPackage = this.director.constructMemoryOptimizedVM(providerLower, size, optionalParams);
          break;
        case 'compute-optimized':
          vmPackage = this.director.constructComputeOptimizedVM(providerLower, size, optionalParams);
          break;
        default:
          throw new Error(`Tipo de VM '${vmType}' no soportado. Use: standard, memory-optimized, compute-optimized`);
      }

      // Validar que el paquete sea válido
      if (!vmPackage.isValid()) {
        throw new Error('El paquete de VM construido no es válido');
      }

      // Extraer recursos del paquete
      const vm = vmPackage.getVirtualMachine();
      const network = vmPackage.getNetwork();
      const disk = vmPackage.getDisk();

      // Guardar en base de datos
      await this.saveResourceFamily(vm, network, disk);

      const result = new ProvisioningResult(
        'success',
        vm.getId(),
        provider,
        new Date()
      );

      // Obtener ID de la VM en la base de datos para logging
      const { data: vmData } = await supabase
        .from('virtual_machines')
        .select('id')
        .eq('vm_id', vm.getId())
        .maybeSingle();

      await Logger.logResult(result, vmData?.id, { vmType, size, ...optionalParams });

      return result;

    } catch (error) {
      const result = new ProvisioningResult(
        'error',
        null,
        provider,
        new Date(),
        error.message
      );

      await Logger.logResult(result, null, { vmType, size, ...optionalParams });

      return result;
    }
  }
}

module.exports = ProvisioningService;
