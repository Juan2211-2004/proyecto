import { ObjectId } from "mongodb";

/** Documento tal como se guarda en la colección "authors". */
export interface Author {
    _id?: ObjectId;
    name: string;
    nationality: string;
    birthYear?: number;
    createdAt: Date;
    updatedAt: Date;
}

/** Lo que el cliente puede enviar (sin _id ni fechas: esas las pone el sistema). */
export interface AuthorDTO {
    name?: unknown;
    nationality?: unknown;
    birthYear?: unknown;
}
