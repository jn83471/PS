'use strict';

/** @type {import('sequelize-cli').Migration} */
const table = {
  tableName: "DBCHistory",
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

          PlanCode: {
            type: DataTypes.STRING(6),
            allowNull: true
          },
          LblBox: {
            type: DataTypes.STRING(20),
            allowNull: true
          },
          PalletChecked: {
            type: DataTypes.STRING(150),
            allowNull: true
          },
          MasterChecked: {
            type: DataTypes.STRING(100),
            allowNull: true
          },
          AsnChecked: {
            type: DataTypes.STRING(100),
            allowNull: true
          },
          CheckedBy: {
            type: Sequelize.INTEGER,
            allowNull: true,
            references: {
              model: 'Users',
              key: 'id'
            },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE'
          },
          createdAt: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.fn('GETDATE')
          },
          updatedAt: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.fn('GETDATE')
          }

        }, {
          transaction: transaction
        });
      }
      );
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
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable(table, { transaction });
    });
  }
};
