import { ObjectId } from "mongodb";
import { BadRequestError } from "../errors/AppError";

/**
 * Validaciones reutilizables por los servicios de todos los módulos.
 * Cada función devuelve el valor ya limpio o lanza un 400 (BadRequestError).
 */

export const requireString = (value: unknown, field: string): string => {
    if (typeof value !== "string" || value.trim() === "") {
        throw new BadRequestError(`El campo '${field}' es obligatorio y debe ser un texto no vacío`);
    }
    return value.trim();
};

export const optionalPositiveInt = (value: unknown, field: string): number | undefined => {
    if (value === undefined || value === null || value === "") return undefined;
    if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
        throw new BadRequestError(`El campo '${field}' debe ser un número entero positivo`);
    }
    return value;
};

export const optionalInt = (value: unknown, field: string): number | undefined => {
    if (value === undefined || value === null || value === "") return undefined;
    if (typeof value !== "number" || !Number.isInteger(value)) {
        throw new BadRequestError(`El campo '${field}' debe ser un número entero`);
    }
    return value;
};

export const requireBoolean = (value: unknown, field: string): boolean => {
    if (typeof value !== "boolean") {
        throw new BadRequestError(`El campo '${field}' debe ser booleano (true o false)`);
    }
    return value;
};

export const requireDate = (value: unknown, field: string): Date => {
    if (typeof value !== "string" && !(value instanceof Date)) {
        throw new BadRequestError(`El campo '${field}' es obligatorio y debe ser una fecha (ej: "2026-12-01")`);
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        throw new BadRequestError(`El campo '${field}' no es una fecha válida`);
    }
    return date;
};

export const toObjectId = (id: unknown, field = "id"): ObjectId => {
    if (typeof id !== "string" || !ObjectId.isValid(id) || id.length !== 24) {
        throw new BadRequestError(`El campo '${field}' no es un identificador válido`);
    }
    return new ObjectId(id);
};

/** Lee ?available=true / ?returned=false del query string. */
export const parseBooleanQuery = (value: unknown, field: string): boolean | undefined => {
    if (value === undefined) return undefined;
    if (value === "true") return true;
    if (value === "false") return false;
    throw new BadRequestError(`El filtro '${field}' debe ser true o false`);
};

export interface Pagination {
    page: number;
    limit: number;
    skip: number;
}

/** Lee ?page=1&limit=10. Si no se envían, devuelve hasta 100 registros. */
export const parsePagination = (query: Record<string, unknown>): Pagination => {
    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 100 : Number(query.limit);
    if (!Number.isInteger(page) || page < 1) {
        throw new BadRequestError("El parámetro 'page' debe ser un entero mayor o igual a 1");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new BadRequestError("El parámetro 'limit' debe ser un entero entre 1 y 100");
    }
    return { page, limit, skip: (page - 1) * limit };
};

export interface Paginated<T> {
    data: T[];
    total: number;
}
