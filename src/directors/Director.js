/**
 * Director - Orquesta la construcción de máquinas virtuales usando el patrón Builder
 *
 * Responsabilidades:
 * - Define políticas de construcción según tipo de VM y proveedor
 * - Determina valores de vCPU y RAM según especificaciones cloud
 * - Coordina la secuencia de llamadas al Builder
 * - Aplica configuraciones específicas por proveedor
 *
 * Tipos de VM soportados:
 * - Standard: Propósito general (balanced)
 * - Memory-Optimized: Alta memoria RAM
 * - Compute-Optimized: Alto CPU/disco
 */
class Director {
  /**
   * Constructor del Director
   * @param {IVirtualMachineBuilder} builder - Builder específico del proveedor
   */
  constructor(builder) {
    this.builder = builder;
  }

  /**
   * Cambia el builder activo del director
   * @param {IVirtualMachineBuilder} builder - Nuevo builder
   */
  setBuilder(builder) {
    this.builder = builder;
  }

  /**
   * Construye una VM estándar de propósito general
   * Configuración balanceada entre CPU y memoria
   * @param {string} provider - Proveedor (aws, azure, gcp, onpremise)
   * @param {string} size - Tamaño (small, medium, large)
   * @param {Object} params - Parámetros opcionales (firewallRules, publicIP, iops, keyPairName)
   * @returns {VirtualMachinePackage} - Paquete completo de recursos
   */
  constructStandardVM(provider, size, params = {}) {
    const config = this._getStandardConfig(provider, size);

    this.builder
      .setVCPUs(config.vcpus)
      .setMemoryGB(config.memoryGB)
      .setMemoryOptimization(false)
      .setDiskOptimization(false);

    this._applyOptionalParams(params);

    return this.builder.getResult();
  }

  /**
   * Construye una VM optimizada para memoria
   * Alta capacidad de RAM para cargas intensivas en memoria
   * @param {string} provider - Proveedor (aws, azure, gcp, onpremise)
   * @param {string} size - Tamaño (small, medium, large)
   * @param {Object} params - Parámetros opcionales
   * @returns {VirtualMachinePackage} - Paquete completo de recursos
   */
  constructMemoryOptimizedVM(provider, size, params = {}) {
    const config = this._getMemoryOptimizedConfig(provider, size);

    this.builder
      .setVCPUs(config.vcpus)
      .setMemoryGB(config.memoryGB)
      .setMemoryOptimization(true)
      .setDiskOptimization(false);

    this._applyOptionalParams(params);

    return this.builder.getResult();
  }

  /**
   * Construye una VM optimizada para cómputo
   * Alto rendimiento de CPU y disco para cargas computacionales
   * @param {string} provider - Proveedor (aws, azure, gcp, onpremise)
   * @param {string} size - Tamaño (small, medium, large)
   * @param {Object} params - Parámetros opcionales
   * @returns {VirtualMachinePackage} - Paquete completo de recursos
   */
  constructComputeOptimizedVM(provider, size, params = {}) {
    const config = this._getComputeOptimizedConfig(provider, size);

    this.builder
      .setVCPUs(config.vcpus)
      .setMemoryGB(config.memoryGB)
      .setMemoryOptimization(false)
      .setDiskOptimization(true);

    this._applyOptionalParams(params);

    return this.builder.getResult();
  }

  /**
   * Aplica parámetros opcionales al builder
   * @private
   * @param {Object} params - Parámetros opcionales del usuario
   */
  _applyOptionalParams(params) {
    if (params.firewallRules) {
      this.builder.setFirewallRules(params.firewallRules);
    }

    if (params.publicIP !== undefined) {
      this.builder.setPublicIP(params.publicIP);
    }

    if (params.iops) {
      this.builder.setIOPS(params.iops);
    }

    if (params.keyPairName) {
      this.builder.setKeyPairName(params.keyPairName);
    }
  }

  /**
   * Configuraciones de VM estándar por proveedor y tamaño
   * Basadas en especificaciones reales de cloud providers
   * @private
   */
  _getStandardConfig(provider, size) {
    const configs = {
      aws: {
        small: { instanceType: 't3.medium', vcpus: 2, memoryGB: 4 },
        medium: { instanceType: 'm5.large', vcpus: 2, memoryGB: 8 },
        large: { instanceType: 'm5.xlarge', vcpus: 4, memoryGB: 16 }
      },
      azure: {
        small: { instanceType: 'D2s_v3', vcpus: 2, memoryGB: 8 },
        medium: { instanceType: 'D4s_v3', vcpus: 4, memoryGB: 16 },
        large: { instanceType: 'D8s_v3', vcpus: 8, memoryGB: 32 }
      },
      gcp: {
        small: { instanceType: 'e2-standard-2', vcpus: 2, memoryGB: 8 },
        medium: { instanceType: 'e2-standard-4', vcpus: 4, memoryGB: 16 },
        large: { instanceType: 'e2-standard-8', vcpus: 8, memoryGB: 32 }
      },
      onpremise: {
        small: { instanceType: 'onprem-std1', vcpus: 2, memoryGB: 4 },
        medium: { instanceType: 'onprem-std2', vcpus: 4, memoryGB: 8 },
        large: { instanceType: 'onprem-std3', vcpus: 8, memoryGB: 16 }
      }
    };

    return configs[provider.toLowerCase()][size] || configs[provider.toLowerCase()]['small'];
  }

  /**
   * Configuraciones de VM optimizada en memoria
   * Ratio memoria/CPU más alto para cargas RAM-intensive
   * @private
   */
  _getMemoryOptimizedConfig(provider, size) {
    const configs = {
      aws: {
        small: { instanceType: 'r5.large', vcpus: 2, memoryGB: 16 },
        medium: { instanceType: 'r5.xlarge', vcpus: 4, memoryGB: 32 },
        large: { instanceType: 'r5.2xlarge', vcpus: 8, memoryGB: 64 }
      },
      azure: {
        small: { instanceType: 'E2s_v3', vcpus: 2, memoryGB: 16 },
        medium: { instanceType: 'E4s_v3', vcpus: 4, memoryGB: 32 },
        large: { instanceType: 'E8s_v3', vcpus: 8, memoryGB: 64 }
      },
      gcp: {
        small: { instanceType: 'n2-highmem-2', vcpus: 2, memoryGB: 16 },
        medium: { instanceType: 'n2-highmem-4', vcpus: 4, memoryGB: 32 },
        large: { instanceType: 'n2-highmem-8', vcpus: 8, memoryGB: 64 }
      },
      onpremise: {
        small: { instanceType: 'onprem-mem1', vcpus: 2, memoryGB: 16 },
        medium: { instanceType: 'onprem-mem2', vcpus: 4, memoryGB: 32 },
        large: { instanceType: 'onprem-mem3', vcpus: 8, memoryGB: 64 }
      }
    };

    return configs[provider.toLowerCase()][size] || configs[provider.toLowerCase()]['small'];
  }

  /**
   * Configuraciones de VM optimizada en cómputo
   * Ratio CPU/memoria alto para procesamiento intensivo
   * @private
   */
  _getComputeOptimizedConfig(provider, size) {
    const configs = {
      aws: {
        small: { instanceType: 'c5.large', vcpus: 2, memoryGB: 4 },
        medium: { instanceType: 'c5.xlarge', vcpus: 4, memoryGB: 8 },
        large: { instanceType: 'c5.2xlarge', vcpus: 8, memoryGB: 16 }
      },
      azure: {
        small: { instanceType: 'F2s_v2', vcpus: 2, memoryGB: 4 },
        medium: { instanceType: 'F4s_v2', vcpus: 4, memoryGB: 8 },
        large: { instanceType: 'F8s_v2', vcpus: 8, memoryGB: 16 }
      },
      gcp: {
        small: { instanceType: 'n2-highcpu-2', vcpus: 2, memoryGB: 2 },
        medium: { instanceType: 'n2-highcpu-4', vcpus: 4, memoryGB: 4 },
        large: { instanceType: 'n2-highcpu-8', vcpus: 8, memoryGB: 8 }
      },
      onpremise: {
        small: { instanceType: 'onprem-cpu1', vcpus: 2, memoryGB: 2 },
        medium: { instanceType: 'onprem-cpu2', vcpus: 4, memoryGB: 4 },
        large: { instanceType: 'onprem-cpu3', vcpus: 8, memoryGB: 8 }
      }
    };

    return configs[provider.toLowerCase()][size] || configs[provider.toLowerCase()]['small'];
  }
}

module.exports = Director;
