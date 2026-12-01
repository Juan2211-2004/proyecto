import { app } from "./app";
import { env } from "./config/env";
import { connectDB, createIndexes } from "./config/database";

const bootstrap = async (): Promise<void> => {
    await connectDB();
    await createIndexes();

    app.listen(env.port, () => {
        console.log(`Servidor corriendo en el puerto ${env.port} [${env.nodeEnv}]`);
    });
};

bootstrap().catch((error) => {
    console.error("Error al iniciar la aplicación:", error);
    process.exit(1);
});
