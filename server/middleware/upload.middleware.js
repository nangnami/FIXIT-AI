import multer from "multer";

const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
];

const upload = multer({

    storage: multer.memoryStorage(),

    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 0
    },

    fileFilter(req, file, callback) {

        if (!allowedTypes.includes(file.mimetype)) {

            return callback(
                new Error(
                    "Only JPG, PNG, and WebP images are allowed."
                )
            );

        }

        callback(null, true);

    }

}).single("photo");

export function uploadPhoto(req, res, next) {

    upload(req, res, error => {

        if (error) {

            return res.status(400).json({

                success: false,

                message:
                    error.code === "LIMIT_FILE_SIZE"
                        ? "Photo must not exceed 5 MB."
                        : error.message

            });

        }

        if (!req.file) {

            return res.status(400).json({

                success: false,

                message: "Please select a photo."

            });

        }

        next();

    });

}