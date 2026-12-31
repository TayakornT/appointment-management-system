// The requests that customers, services, categories and staff members share.
import { HttpError } from '../middleware/httpError.js';

// `name` is used in messages, and `service` has findById, create, update and remove
export function records(name, service) {
  const found = (record) => {
    if (!record) throw new HttpError(404, `This ${name} does not exist`);
    return record;
  };
  return {
    get: async (req, res) => res.json(found(await service.findById(req.params.id))),
    create: async (req, res) => res.status(201).json(await service.create(req.body)),
    update: async (req, res) => {
      found(await service.findById(req.params.id));
      res.json(await service.update(req.params.id, req.body));
    },
    remove: async (req, res) => {
      found(await service.remove(req.params.id));
      res.status(204).end();
    },
  };
}
