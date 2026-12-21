const { sendBotifyTemplate } = require("./botifyWhatsapp");

const sendTemplate = async ({
  phone,
  templateName,
  templateData = [],
  category,
  urlParameter = "",
}) => {
  return await sendBotifyTemplate({
    phone,
    templateName,
    templateData,
    category,
    urlParameter,
  });
};

module.exports = { sendTemplate };

