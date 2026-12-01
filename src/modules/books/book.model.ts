import { ObjectId } from "mongodb";

/** Documento tal como se guarda en la colección "books". */
export interface Book {
    _id?: ObjectId;
    title: string;
    isbn: string;
    authorId: ObjectId; // referencia a authors._id
    year?: number;
    available: boolean;
    createdAt: Date;
    updatedAt: Date;
}

/** Lo que el cliente puede enviar. */
export interface BookDTO {
    title?: unknown;
    isbn?: unknown;
    authorId?: unknown;
    year?: unknown;
    available?: unknown;
}

/** Filtros del listado: GET /books?available=true&authorId=... */
export interface BookFilter {
    available?: boolean;
    authorId?: ObjectId;
}
