'use strict';

/** @type {import('sequelize-cli').Migration} */
const table = {
  tableName: "DBCOmitAsn",
  schema: "dbo"
};
module.exports = {
  async up(queryInterface, Sequelize) {
    const { DataTypes } = Sequelize;
    try {
      await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.createTable(table, {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
        allowNull: false
      },

      ASN: {
        type: DataTypes.STRING(15),
        allowNull: true
      },
      }, { transaction });
    });
    } catch (error) {
      console.log('ERROR COMPLETO');
      console.dir(error, { depth: null });
      console.log('PARENT');
      console.log(error.parent);
      console.log('ORIGINAL');
      console.log(error.original);
      console.log('MESSAGE');
      console.log(error.message);
      throw error;
    }
  },

  async down(queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable(table, { transaction });
    });
  }
};
