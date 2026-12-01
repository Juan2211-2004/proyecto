import path from "path";
import express from "express";
import cors from "cors";
import compression from "compression";
import helmet from "helmet";
import morgan from "morgan";

import v1Routes from "./api/v1/index";
import { notFound, errorHandler } from "./shared/middlewares/errorHandler";


export const app = express();
app.use(express.json());
// exposedHeaders: permite que el frontend lea el total de registros (paginación)
app.use(cors({ exposedHeaders: ["X-Total-Count"] }));
app.use(compression());
app.use(helmet());
app.use(morgan("dev"));

// Health check
app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok", uptime: process.uptime() });
});

app.use("/api/v1", v1Routes);

// Frontend (HTML, CSS y JS) servido desde la carpeta /public en la raíz del proyecto
app.use(express.static(path.join(__dirname, "..", "public")));

// Manejo de rutas no encontradas y errores (siempre al final)
app.use(notFound);
app.use(errorHandler);
