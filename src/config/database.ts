import { MongoClient, Db } from "mongodb";
import { env } from "./env";

let client: MongoClient;
let db: Db;

export const connectDB = async (): Promise<void> => {
    client = new MongoClient(env.mongoUri);
    await client.connect();
    db = client.db(env.mongoDBName);
    console.log(`Conectado a MongoDB (db: ${env.mongoDBName})`);
};

export const getDb = (): Db => {
    if (!db) {
        throw new Error("La base de datos no ha sido inicializada");
    }
    return db;
};

/**
 * Índices de la base de datos. Se crean al arrancar (si ya existen, Mongo no hace nada).
 * - books.isbn único: garantiza en la BD que no se repita el ISBN.
 * - books.authorId y loans.bookId: aceleran las búsquedas por relación.
 */
export const createIndexes = async (): Promise<void> => {
    const database = getDb();
    await database.collection("books").createIndex({ isbn: 1 }, { unique: true });
    await database.collection("books").createIndex({ authorId: 1 });
    await database.collection("loans").createIndex({ bookId: 1, returned: 1 });
};
