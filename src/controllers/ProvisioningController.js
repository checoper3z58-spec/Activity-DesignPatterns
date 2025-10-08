const ProvisioningService = require('../services/ProvisioningService');
const ProvisioningServiceBuilder = require('../services/ProvisioningServiceBuilder');

/**
 * Controlador REST para gestionar operaciones de aprovisionamiento
 * Aplica el patrón MVC (Controlador)
 * Soporta dos modos de aprovisionamiento:
 * - Abstract Factory (aprovisionamiento directo)
 * - Builder + Director (aprovisionamiento con tipos predefinidos)
 */
class ProvisioningController {
  constructor() {
    // Servicio con Abstract Factory
    this.service = new ProvisioningService();
    // Servicio con Builder + Director
    this.serviceBuilder = new ProvisioningServiceBuilder();
  }

  /**
   * Aprovisiona una nueva máquina virtual
   * POST /api/provision
   * @param {Request} req - Request de Express
   * @param {Response} res - Response de Express
   */
  async provision(req, res) {
    try {
      const { provider, params } = req.body;

      if (!provider || !params) {
        return res.status(400).json({
          error: 'Parámetros inválidos',
          message: 'Se requieren "provider" y "params"'
        });
      }

      const result = await this.service.provision(provider, params);

      if (result.status === 'error') {
        return res.status(500).json({
          status: 'error',
          message: result.errorMessage,
          provider: result.provider,
          timestamp: result.timestamp
        });
      }

      return res.status(201).json({
        status: 'success',
        vmId: result.vmId,
        provider: result.provider,
        timestamp: result.timestamp
      });

    } catch (error) {
      return res.status(500).json({
        status: 'error',
        message: error.message
      });
    }
  }

  /**
   * Obtiene todas las máquinas virtuales
   * GET /api/vms
   * @param {Request} req - Request de Express
   * @param {Response} res - Response de Express
   */
  async getAllVMs(req, res) {
    try {
      const vms = await this.service.getAllVMs();
      return res.status(200).json({
        status: 'success',
        count: vms.length,
        data: vms
      });
    } catch (error) {
      return res.status(500).json({
        status: 'error',
        message: error.message
      });
    }
  }

  /**
   * Obtiene una máquina virtual por ID
   * GET /api/vms/:vmId
   * @param {Request} req - Request de Express
   * @param {Response} res - Response de Express
   */
  async getVMById(req, res) {
    try {
      const { vmId } = req.params;
      const vm = await this.service.getVMById(vmId);
      return res.status(200).json({
        status: 'success',
        data: vm
      });
    } catch (error) {
      return res.status(404).json({
        status: 'error',
        message: error.message
      });
    }
  }

  /**
   * Obtiene los logs de aprovisionamiento
   * GET /api/logs
   * @param {Request} req - Request de Express
   * @param {Response} res - Response de Express
   */
  async getLogs(req, res) {
    try {
      const logs = await this.service.getLogs();
      return res.status(200).json({
        status: 'success',
        count: logs.length,
        data: logs
      });
    } catch (error) {
      return res.status(500).json({
        status: 'error',
        message: error.message
      });
    }
  }

  /**
   * Aprovisiona VM usando Builder + Director (MÉTODO RECOMENDADO)
   * POST /api/provision/builder
   *
   * El Director asigna automáticamente vCPU y RAM según tipo y tamaño
   * Ejemplo de request body:
   * {
   *   "provider": "aws",
   *   "vmType": "standard",
   *   "size": "medium",
   *   "optionalParams": {
   *     "firewallRules": ["HTTP", "HTTPS"],
   *     "publicIP": true,
   *     "iops": 3000,
   *     "keyPairName": "my-key"
   *   }
   * }
   *
   * @param {Request} req - Request de Express
   * @param {Response} res - Response de Express
   */
  async provisionWithBuilder(req, res) {
    try {
      const { provider, vmType, size, optionalParams } = req.body;

      // Validar parámetros requeridos
      if (!provider || !vmType || !size) {
        return res.status(400).json({
          error: 'Parámetros inválidos',
          message: 'Se requieren: provider, vmType (standard|memory-optimized|compute-optimized), size (small|medium|large)',
          example: {
            provider: "aws",
            vmType: "standard",
            size: "medium",
            optionalParams: {
              firewallRules: ["HTTP", "HTTPS"],
              publicIP: true,
              iops: 3000,
              keyPairName: "my-key"
            }
          }
        });
      }

      // Aprovisionar usando Builder + Director
      const result = await this.service.provisionWithBuilder(
        provider,
        vmType,
        size,
        optionalParams || {}
      );

      if (result.status === 'error') {
        return res.status(500).json({
          status: 'error',
          message: result.errorMessage,
          provider: result.provider,
          timestamp: result.timestamp
        });
      }

      return res.status(201).json({
        status: 'success',
        vmId: result.vmId,
        provider: result.provider,
        vmType: vmType,
        size: size,
        timestamp: result.timestamp,
        message: 'VM provisionada exitosamente usando Builder + Director'
      });

    } catch (error) {
      return res.status(500).json({
        status: 'error',
        message: error.message
      });
    }
  }
}

module.exports = ProvisioningController;
