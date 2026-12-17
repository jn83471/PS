'use strict';

/** @type {import('sequelize-cli').Migration} */
const table = {
  tableName: "MachineTimePlanAction",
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
          MachinesId: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: {
              model: 'Machines',
              key: 'id'
            },
            onUpdate: 'CASCADE',
            onDelete: 'NO ACTION'
          },
          LineName: {
            type: DataTypes.STRING(100),
            allowNull: true
          },
          Supervisor: {
            type: DataTypes.STRING(150),
            allowNull: true
          },
          Lider: {
            type: DataTypes.STRING(150),
            allowNull: true
          },
          NoPart: {
            type: DataTypes.STRING(100),
            allowNull: true
          },
          Total: {
            type: DataTypes.INTEGER,
            allowNull: true
          },
          Formation: {
            type: DataTypes.STRING(100),
            allowNull: true
          },
          Shift: {
            type: DataTypes.STRING(50),
            allowNull: true
          },


          // Comentarios de texto largo.
          comments: {
            type: DataTypes.TEXT,
            allowNull: true
          },

          // Resultados e inicio del plan.
          Reals: {
            type: DataTypes.INTEGER,
            allowNull: true
          },
          Starts: {
            type: DataTypes.INTEGER,
            allowNull: true
          },

          // Valores por hora.
          FirstHour: {
            type: DataTypes.INTEGER,
            allowNull: true
          },
          SecondHour: {
            type: DataTypes.INTEGER,
            allowNull: true
          },
          ThirdHour: {
            type: DataTypes.INTEGER,
            allowNull: true
          },
          FourthHour: {
            type: DataTypes.INTEGER,
            allowNull: true
          },
          FifthhHour: {
            type: DataTypes.INTEGER,
            allowNull: true
          },
          SixthHour: {
            type: DataTypes.INTEGER,
            allowNull: true
          },
          SeventhHour: {
            type: DataTypes.INTEGER,
            allowNull: true
          },
          EighthHour: {
            type: DataTypes.INTEGER,
            allowNull: true
          },
          NinethHour: {
            type: DataTypes.INTEGER,
            allowNull: true
          },
          TenththHour: {
            type: DataTypes.INTEGER,
            allowNull: true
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

        },{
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
